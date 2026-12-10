/**
 * Minimal ambient declaration for `sync-fetch` (untyped CJS package).
 * Only the surface used by the POC is declared. Note: sync-fetch blocks via
 * `child_process.execFileSync`, so it is desktop-only; mobile replaces it
 * with the local SyncBridge (worker_threads + Atomics.wait).
 */
declare module 'sync-fetch' {
  interface ISyncFetchResponse {
    status: number;
    ok: boolean;
    text: () => string;
    json: () => unknown;
    arrayBuffer: () => ArrayBuffer;
  }
  interface ISyncFetchInit {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    timeout?: number;
  }
  function syncFetch(resource: string | URL, init?: ISyncFetchInit): ISyncFetchResponse;
  export default syncFetch;
}
