import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';

const PAYLOAD_SIZE = 1024 * 1024; // 1 MiB
const DEFAULT_TIMEOUT_MS = 15_000;

export interface ISyncResponse {
  status: number; // -1 means fetch error
  bodyText: string;
}

/**
 * Minimal `Atomics.wait` + worker_threads bridge that performs an HTTP GET
 * synchronously on the main thread. This mirrors how `sync-fetch` works and
 * validates the exact mechanism the drpy engine (t3Drpy/inject.ts) depends on.
 */
export class SyncBridge {
  private worker: Worker;
  private ctrl: Int32Array;
  private payload: Uint8Array;

  constructor() {
    const sab = new SharedArrayBuffer(3 * 4);
    this.ctrl = new Int32Array(sab);
    this.payload = new Uint8Array(new SharedArrayBuffer(PAYLOAD_SIZE));
    this.worker = new Worker(fileURLToPath(new URL('workers/syncWorker.mjs', import.meta.url)));
    this.worker.unref();
  }

  public get(url: string, timeoutMs: number = DEFAULT_TIMEOUT_MS): ISyncResponse {
    Atomics.store(this.ctrl, 0, 1);
    this.worker.postMessage({ url, ctrl: this.ctrl, payload: this.payload });

    // Block the main thread until the worker notifies, polling the timeout.
    const deadline = Date.now() + timeoutMs;
    while (Atomics.load(this.ctrl, 0) !== 2) {
      const waitMs = deadline - Date.now();
      if (waitMs <= 0) {
        throw new Error(`SyncBridge timeout after ${timeoutMs}ms for ${url}`);
      }
      Atomics.wait(this.ctrl, 0, 1, Math.min(waitMs, 1000));
    }

    const status = Atomics.load(this.ctrl, 1);
    const length = Atomics.load(this.ctrl, 2);
    const bodyText = new TextDecoder().decode(this.payload.subarray(0, length));
    return { status, bodyText };
  }

  public async terminate(): Promise<void> {
    await this.worker.terminate();
  }
}
