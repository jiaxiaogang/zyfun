import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';

import axios from 'axios';
import { drizzle } from 'drizzle-orm/node-sqlite';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import syncFetch from 'sync-fetch';
import workerpool from 'workerpool';

import { SyncBridge } from './syncBridge';

export type CapabilityStatus = 'PASS' | 'FAIL' | 'SKIP';

export interface ICapabilityResult {
  name: string;
  group: 'runtime' | 'worker' | 'sync-io' | 'db' | 'network' | 'server';
  status: CapabilityStatus;
  detail: string;
  ms: number;
}

type CheckFn = () => Promise<string> | string;

/**
 * v18-compatible replacement for `import.meta.dirname` in load-bearing paths
 * (`new URL('.', import.meta.url)` works since node 12). The bundled output
 * must boot on both the placeholder v18 runtime and digidem v24.
 */
const fromHere = (relativePath: string): string => fileURLToPath(new URL(relativePath, import.meta.url));

const runCheck = async (name: string, group: ICapabilityResult['group'], fn: CheckFn): Promise<ICapabilityResult> => {
  const start = Date.now();
  try {
    const detail = await fn();
    return { name, group, status: 'PASS', detail, ms: Date.now() - start };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { name, group, status: 'FAIL', detail, ms: Date.now() - start };
  }
};

const pocSchema = sqliteTable('poc_movie', {
  id: integer('id').primaryKey(),
  name: text('name').notNull(),
});

const workerEval = (code: string, message?: unknown): Promise<unknown> =>
  new Promise((resolve, reject) => {
    const worker = new Worker(code, { eval: true });
    worker.once('message', (msg) => {
      resolve(msg);
      worker.terminate();
    });
    worker.once('error', reject);
    if (message !== undefined) worker.postMessage(message);
  });

/**
 * M0 capability matrix — the go/no-go gate for the embedded Node runtime.
 * The same bundle runs on the desktop dev machine (node 24) and later inside
 * nodejs-mobile; on-device results are the authoritative ones.
 */
export const runCapabilities = async (baseUrl: string): Promise<ICapabilityResult[]> => {
  const results: ICapabilityResult[] = [];

  // ---- runtime ----
  results.push({
    name: 'esm_top_level_await',
    group: 'runtime',
    status: 'PASS', // reaching this line means the ESM entry finished a top-level await
    detail: 'entry module completed top-level await (server.listen)',
    ms: 0,
  });

  results.push({
    name: 'process_platform',
    group: 'runtime',
    status: 'PASS',
    detail: `process.platform=${process.platform} node=${process.versions.node} ${
      (process.versions as Record<string, string | undefined>).mobile ? `mobile=${process.versions.mobile}` : ''
    }`.trim(),
    ms: 0,
  });

  results.push(
    await runCheck('import_meta_dirname', 'runtime', () => {
      // node >=20.11 only — informational: expected FAIL on the placeholder
      // v18 runtime, PASS on digidem v24 (the actual gate target).
      if (import.meta.dirname === undefined) throw new Error('import.meta.dirname undefined (node < 20.11)');
      return import.meta.dirname;
    }),
  );

  results.push(
    await runCheck('intl', 'runtime', () => {
      const formatted = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium' }).format(new Date('2026-12-10'));
      const sorted = ['中', 'a', 'Z'].sort(new Intl.Collator('zh').compare);
      return `date="${formatted}" sort=${sorted.join(',')}`;
    }),
  );

  results.push(
    await runCheck('unicode_property_regex', 'runtime', () => {
      const matched = '中文abc'.match(/\p{Script=Han}/gu);
      if (!matched) throw new Error('no match for /\\p{Script=Han}/u');
      return `matched "${matched[0]}"`;
    }),
  );

  // ---- db ----
  results.push(
    await runCheck('node_sqlite_raw', 'db', async () => {
      const { DatabaseSync } = await import('node:sqlite');
      const db = new DatabaseSync(':memory:');
      try {
        db.exec('CREATE TABLE poc(id INTEGER PRIMARY KEY, name TEXT)');
        db.prepare('INSERT INTO poc(name) VALUES (?)').run('hello');
        const row = db.prepare('SELECT id, name FROM poc WHERE id = 1').get() as { id: number; name: string };
        if (row.name !== 'hello') throw new Error(`unexpected row: ${JSON.stringify(row)}`);
        return 'in-memory DDL + CRUD ok';
      } finally {
        db.close();
      }
    }),
  );

  results.push(
    await runCheck('drizzle_node_sqlite', 'db', async () => {
      const { DatabaseSync } = await import('node:sqlite');
      const client = new DatabaseSync(fromHere('poc-drizzle.db'));
      try {
        const db = drizzle({ client });
        // migration-style DDL, then drizzle CRUD
        client.exec('CREATE TABLE IF NOT EXISTS poc_movie(id INTEGER PRIMARY KEY, name TEXT NOT NULL)');
        db.delete(pocSchema).run();
        db.insert(pocSchema).values({ id: 1, name: 'drizzle-ok' }).run();
        const rows = db.select().from(pocSchema).all();
        if (rows[0]?.name !== 'drizzle-ok') throw new Error(`unexpected rows: ${JSON.stringify(rows)}`);
        return 'drizzle(node-sqlite) DDL + insert + select.all() ok';
      } catch (error) {
        const cause = error instanceof Error && error.cause instanceof Error ? ` | cause: ${error.cause.message}` : '';
        throw new Error(`${error instanceof Error ? error.message : String(error)}${cause}`);
      } finally {
        client.close();
      }
    }),
  );

  results.push(
    await runCheck('better_sqlite3_prebuild', 'db', async () => {
      const require = createRequire(import.meta.url);
      let Database: new (path: string) => { exec: (sql: string) => void; close: () => void };
      try {
        Database = require('better-sqlite3');
      } catch {
        return 'SKIP: better-sqlite3 (digidem prebuild) not installed in this environment';
      }
      const db = new Database(':memory:');
      try {
        db.exec('CREATE TABLE poc(id INTEGER PRIMARY KEY, name TEXT)');
        return 'native prebuild loads + DDL ok';
      } finally {
        db.close();
      }
    }),
  );

  // ---- worker ----
  results.push(
    await runCheck('worker_threads_roundtrip', 'worker', async () => {
      const reply = await workerEval(
        `require('node:worker_threads').parentPort.on('message', m => {
        require('node:worker_threads').parentPort.postMessage('pong:' + m);
      })`,
        'hi',
      );
      if (reply !== 'pong:hi') throw new Error(`unexpected reply: ${String(reply)}`);
      return 'eval worker ping-pong ok';
    }),
  );

  results.push(
    await runCheck('atomics_wait_in_worker', 'worker', async () => {
      // The critical gate: worker blocks on Atomics.wait, main thread wakes it.
      const sab = new SharedArrayBuffer(4);
      const flag = new Int32Array(sab);
      const worker = new Worker(
        `
        const { parentPort } = require('node:worker_threads');
        parentPort.on('message', (sab) => {
          const flag = new Int32Array(sab);
          const before = Atomics.wait(flag, 0, 0, 5000);
          parentPort.postMessage('woke:' + before + ':val=' + Atomics.load(flag, 0));
        });
      `,
        { eval: true },
      );
      const reply = await new Promise<string>((resolve, reject) => {
        worker.once('message', (m) => {
          resolve(String(m));
          worker.terminate();
        });
        worker.once('error', reject);
        worker.postMessage(sab);
        setTimeout(() => Atomics.store(flag, 0, 42) && Atomics.notify(flag, 0, 1), 50);
      });
      if (!reply.includes('woke:ok:val=42')) throw new Error(`unexpected reply: ${reply}`);
      return 'Atomics.wait + notify in worker ok';
    }),
  );

  results.push(
    await runCheck('sync_atomics_fetch_remote', 'sync-io', () => {
      // NOTE: must target a REMOTE url. A synchronous fetch against this
      // process's own fastify deadlocks by design: the blocking Atomics.wait
      // stalls the event loop that would serve the request. Desktop
      // sync-fetch (execFileSync + child node) has the exact same property,
      // so this is behavior parity, not a mobile regression.
      const bridge = new SyncBridge();
      try {
        const res = bridge.get('https://example.com');
        if (res.status !== 200) throw new Error(`status ${res.status}`);
        if (!res.bodyText.includes('<title>Example Domain</title>')) {
          throw new Error(`unexpected body: ${res.bodyText.slice(0, 200)}`);
        }
        return `sync GET ${res.status}, body ${res.bodyText.length}B`;
      } finally {
        void bridge.terminate();
      }
    }),
  );

  results.push(
    await runCheck('sync_fetch_package', 'sync-io', () => {
      // sync-fetch 0.6 blocks via `execFileSync(node, worker.js)` — it needs
      // child_process and __dirname, both unavailable in an ESM bundle / on
      // nodejs-mobile. The expected failure documents why SyncBridge
      // (worker_threads + Atomics.wait) replaces it on mobile. Skip before
      // even trying on embedded runtimes: process.execPath is the hosting
      // app binary there, and on iOS spawning it forks a second app
      // instance — the single-instance policy then kills the harness.
      if ((process.versions as Record<string, string | undefined>).mobile) {
        return `SKIP: embedded runtime (execPath=${process.execPath}) — SyncBridge replaces sync-fetch`;
      }
      try {
        const res = syncFetch('https://example.com', { timeout: 10_000 });
        return `sync-fetch works here: GET ${res.status} (desktop-only; still replaced on device)`;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return `SKIP: sync-fetch unusable in bundle (${msg}) — expected; SyncBridge replaces it`;
      }
    }),
  );

  results.push(
    await runCheck('workerpool_thread_pool', 'worker', async () => {
      const pool = workerpool.pool(fromHere('workers/poolWorker.mjs'), {
        workerType: 'thread',
        maxWorkers: 2,
      });
      try {
        const pong = await pool.exec('ping', ['m0']);
        const sum = await pool.exec('addNumbers', [2, 3]);
        if (pong !== 'pong:m0' || sum !== 5) throw new Error(`pong=${pong} sum=${sum}`);
        return 'workerpool workerType=thread: ping + addNumbers ok';
      } finally {
        await pool.terminate();
      }
    }),
  );

  // ---- network ----
  results.push(
    await runCheck('axios_outbound', 'network', async () => {
      const res = await axios.get('https://example.com', { timeout: 10_000 });
      return `axios GET https://example.com -> ${res.status}, ${String(res.data).length}B`;
    }),
  );

  results.push(
    await runCheck('undici_fetch_outbound', 'network', async () => {
      const res = await fetch('https://example.com');
      const body = await res.text();
      if (res.status !== 200) throw new Error(`status ${res.status}`);
      return `fetch GET https://example.com -> ${res.status}, ${body.length}B`;
    }),
  );

  // ---- server ----
  results.push(
    await runCheck('fastify_loopback_fetch', 'server', async () => {
      const res = await fetch(`${baseUrl}/ping`);
      const body = (await res.json()) as { pong?: boolean };
      if (res.status !== 200 || !body.pong) throw new Error(`status=${res.status} body=${JSON.stringify(body)}`);
      return `GET ${baseUrl}/ping -> ${res.status} pong=true`;
    }),
  );

  return results;
};
