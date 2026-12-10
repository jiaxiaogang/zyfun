import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import cors from '@fastify/cors';
import fastify from 'fastify';

import { runCapabilities } from './capabilities';
import { SyncBridge } from './syncBridge';

/**
 * M0 POC bundle entry — intentionally kept minimal.
 * Starts a fastify v5 server on 127.0.0.1:9978 (the desktop API contract),
 * then runs the capability matrix. The same bundle runs on the desktop dev
 * machine and inside the embedded nodejs-mobile runtime.
 */

const PORT = 9978;
const HOST = '127.0.0.1';
const BASE_URL = `http://${HOST}:${PORT}`;

const app = fastify({ logger: false });

// Same CORS posture as the desktop FastifyService (origin '*') — the WebView
// origin (http://localhost) differs from the API origin (127.0.0.1).
// eslint-disable-next-line antfu/no-top-level-await -- TLA itself is a POC gate item
await app.register(cors, { origin: '*' });

app.get('/ping', async () => ({ pong: true, ts: Date.now(), platform: process.platform }));

app.get('/capabilities', async () => resultsCache);

// Manual sync bridge probe (callable from the WebView once embedded)
app.get<{ Querystring: { url: string } }>('/sync-test', async (request, reply) => {
  const bridge = new SyncBridge();
  try {
    const res = bridge.get(request.query.url ?? 'https://example.com');
    return reply.code(res.status < 0 ? 502 : 200).send({ status: res.status, body: res.bodyText.slice(0, 2048) });
  } catch (error) {
    return reply.code(500).send({ error: error instanceof Error ? error.message : String(error) });
  } finally {
    void bridge.terminate();
  }
});

// Same shape as capabilities.json — the WebView UI reads data.results/node/platform.
let resultsCache: {
  platform: string;
  node?: string;
  mobile?: string;
  results?: Awaited<ReturnType<typeof runCapabilities>>;
  note?: string;
} = { platform: process.platform, note: 'capability matrix not finished yet' };

// eslint-disable-next-line antfu/no-top-level-await -- TLA itself is a POC gate item
await app.listen({ port: PORT, host: HOST }); // ESM top-level await gate

console.log(`[poc] fastify listening on ${BASE_URL}`);

// eslint-disable-next-line antfu/no-top-level-await -- TLA itself is a POC gate item
const results = await runCapabilities(BASE_URL);
resultsCache = {
  platform: process.platform,
  node: process.versions.node,
  mobile: process.versions.mobile,
  results,
};

const failed = results.filter((r) => r.status === 'FAIL');
const skipped = results.filter((r) => r.status === 'SKIP');
const passed = results.filter((r) => r.status === 'PASS');

const outFile = fileURLToPath(new URL('capabilities.json', import.meta.url));
writeFileSync(outFile, JSON.stringify({ platform: process.platform, node: process.versions.node, results }, null, 2));

for (const r of results) {
  console.log(`[poc] ${r.status.padEnd(4)} ${r.group.padEnd(7)} ${r.name} (${r.ms}ms) ${r.detail}`);
}
console.log(`[poc] summary: ${passed.length} PASS / ${failed.length} FAIL / ${skipped.length} SKIP -> ${outFile}`);

// Desktop validation run: the embedded runtime keeps the script alive on
// device, but a desktop `node dist/main.mjs` would never exit with the
// server listening. POC_EXIT=1 closes it after the matrix is written.
if (process.env.POC_EXIT === '1') {
  // eslint-disable-next-line antfu/no-top-level-await -- TLA itself is a POC gate item
  await app.close();
  process.exit(failed.length > 0 ? 1 : 0);
}
