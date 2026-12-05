// A stand-in for MasterAPI's key/value storage, for tests and for trying the app on your own computer.
//   node server/mockMasterApi.mjs      (listens on 4500, key "dev-key")
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

export function createMockMasterApi({ key = 'dev-key' } = {}) {
  const store = new Map();
  const server = createServer((req, res) => {
    const send = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (req.headers['x-api-key'] !== key) return send(401, { error: 'Bad key' });
    const m = /^\/api\/v1\/kv\/([A-Za-z0-9_.-]+)$/.exec(req.url || '');
    if (!m) return send(404, { error: 'Not found' });
    if (req.method === 'GET') return store.has(m[1]) ? send(200, { value: store.get(m[1]) }) : send(404, { error: 'No such key' });
    if (req.method === 'PUT') {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        try {
          store.set(m[1], JSON.parse(raw).value);
          send(200, { ok: true });
        } catch {
          send(400, { error: 'Bad JSON' });
        }
      });
      return;
    }
    send(405, { error: 'Method not allowed' });
  });
  return { server, store };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 4500;
  createMockMasterApi().server.listen(port, () => console.log(`Mock MasterAPI on http://localhost:${port} (key: dev-key)`));
}
