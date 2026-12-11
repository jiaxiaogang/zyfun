// Throwaway CDP driver for the emulator WebView — usage:
//   node scripts/cdp-eval.mjs '<js expression>'
// The page ws endpoint is discovered via curl :9222/json (see memory notes).
import WebSocket from 'ws';

const expr = process.argv[2];
if (!expr) {
  console.error('usage: node scripts/cdp-eval.mjs "<js expression>"');
  process.exit(1);
}

const pages = await fetch('http://127.0.0.1:9222/json').then((r) => r.json());
const page = pages.find((p) => p.type === 'page');
if (!page) {
  console.error('no debuggable page');
  process.exit(1);
}

const ws = new WebSocket(page.webSocketDebuggerUrl);
const result = await new Promise((resolve, reject) => {
  ws.on('open', () => {
    ws.send(
      JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: { expression: expr, returnByValue: true, awaitPromise: true },
      }),
    );
  });
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString());
    if (msg.id === 1) {
      ws.close();
      resolve(msg.result?.result?.value ?? JSON.stringify(msg.result));
    }
  });
  ws.on('error', reject);
});

console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2));
