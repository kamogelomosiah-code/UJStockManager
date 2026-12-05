// A stand-in for MasterAPI (accounts, key/value storage, email codes), for tests and for trying the app on your own computer.
//   node server/mockMasterApi.mjs      (listens on 4500, key "dev-key")
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

export function createMockMasterApi({ key = 'dev-key', logCodes = false } = {}) {
  const store = new Map(); // kv
  const users = new Map(); // email -> { id, email, password }
  const tokens = new Map(); // token -> email
  const codes = new Map(); // email -> code (the last one "emailed")
  const server = createServer((req, res) => {
    const send = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (req.headers['x-api-key'] !== key) return send(401, { error: 'Bad key' });
    const path = (req.url || '').replace(/^\/api\/v1/, '');
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      let body = {};
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        return send(400, { error: 'Bad JSON' });
      }
      const pub = (u) => ({ id: u.id, email: u.email });
      const start = (u) => {
        const token = `tok_${randomBytes(12).toString('hex')}`;
        tokens.set(token, u.email);
        return { token, user: pub(u) };
      };
      const kv = /^\/kv\/([A-Za-z0-9_.-]+)$/.exec(path);
      if (kv) {
        if (req.method === 'GET') return store.has(kv[1]) ? send(200, { value: store.get(kv[1]) }) : send(404, { error: 'No such key' });
        if (req.method === 'PUT') return store.set(kv[1], body.value), send(200, { ok: true });
      }
      if (req.method === 'POST' && path === '/auth/register') {
        const email = String(body.email || '').toLowerCase();
        if (users.has(email)) return send(409, { error: 'Email already registered' });
        if (String(body.password || '').length < 8) return send(400, { error: 'Password too short' });
        const u = { id: `u_${randomBytes(6).toString('hex')}`, email, password: body.password };
        users.set(email, u);
        return send(201, start(u));
      }
      if (req.method === 'POST' && path === '/auth/login') {
        const u = users.get(String(body.email || '').toLowerCase());
        return u && u.password === body.password ? send(200, start(u)) : send(401, { error: 'Invalid email or password' });
      }
      if (req.method === 'GET' && path === '/auth/me') {
        const email = tokens.get((req.headers.authorization || '').replace(/^Bearer /, ''));
        return email ? send(200, { user: pub(users.get(email)) }) : send(401, { error: 'Not signed in' });
      }
      if (req.method === 'POST' && path === '/otp/send') {
        const code = String(100000 + Math.floor(Math.random() * 900000));
        codes.set(String(body.to).toLowerCase(), code);
        if (logCodes) console.log(`[mock email] code for ${body.to}: ${code}`);
        return send(200, { ok: true });
      }
      if (req.method === 'POST' && path === '/otp/verify') {
        const to = String(body.to).toLowerCase();
        const ok = codes.get(to) === String(body.code);
        return send(200, { valid: ok });
      }
      if (req.method === 'POST' && path === '/auth/reset-password') {
        const u = users.get(String(body.email || '').toLowerCase());
        if (!u) return send(404, { error: 'No such user' });
        u.password = body.password;
        for (const [t, e] of tokens) if (e === u.email) tokens.delete(t);
        return send(200, { ok: true });
      }
      send(404, { error: 'Not found' });
    });
  });
  return { server, store, users, codes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 4500;
  createMockMasterApi({ logCodes: true }).server.listen(port, () => console.log(`Mock MasterAPI on http://localhost:${port} (key: dev-key)`));
}
