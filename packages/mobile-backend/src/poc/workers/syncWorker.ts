import { parentPort } from 'node:worker_threads';

/**
 * Dedicated worker for the synchronous HTTP bridge (syncBridge.ts).
 *
 * The worker performs async I/O (fetch) while the main thread blocks on
 * `Atomics.wait` — the same architecture `sync-fetch` uses internally.
 * Shared layout (all Int32Array on one SAB):
 *   ctrl[0] = 0 idle | 1 task posted | 2 result ready
 *   ctrl[1] = HTTP status code
 *   ctrl[2] = payload byte length
 * Payload bytes live in a separate 1 MiB SAB.
 */
interface ISyncTask {
  url: string;
  ctrl: Int32Array;
  payload: Uint8Array;
}

parentPort!.on('message', (task: ISyncTask) => {
  const { url, ctrl, payload } = task;

  fetch(url)
    .then(async (res) => {
      const body = new Uint8Array(await res.arrayBuffer());
      const copied = body.subarray(0, Math.min(body.length, payload.length));
      payload.set(copied);

      Atomics.store(ctrl, 1, res.status);
      Atomics.store(ctrl, 2, copied.length);
    })
    .catch(() => {
      Atomics.store(ctrl, 1, -1); // -1 = fetch error
      Atomics.store(ctrl, 2, 0);
    })
    .finally(() => {
      Atomics.store(ctrl, 0, 2);
      Atomics.notify(ctrl, 0, 1);
    });
});
