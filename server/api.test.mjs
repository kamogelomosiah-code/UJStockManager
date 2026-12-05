import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createApi } from './api.mjs';
import { createMasterApi } from './masterapi.mjs';
import { createMockMasterApi } from './mockMasterApi.mjs';

const SECRET = 'test-secret-test-secret-test-secret';
const APP = 'https://app.example.com/';
let kv, kvServer, site, base, clock, mail, mailerOn;

const listen = (server) => new Promise((r) => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}`)));

before(async () => {
  const mock = createMockMasterApi({ key: 'k' });
  kv = mock.store;
  kvServer = mock.server;
  const kvUrl = await listen(kvServer);
  clock = Date.now();
  mail = [];
  mailerOn = true;
  const mailer = {
    get enabled() {
      return mailerOn;
    },
    send: async (m) => void mail.push(m),
  };
  const api = createApi({
    store: createMasterApi({ url: kvUrl, key: 'k' }),
    mailer,
    secret: SECRET,
    appUrl: APP,
    allowedOrigins: ['https://pages.example.org'],
    now: () => clock,
    log: { warn() {}, error() {} },
  });
  site = createServer(async (req, res) => {
    if (!(await api(req, res))) res.writeHead(404).end();
  });
  base = await listen(site);
});

after(() => {
  site.close();
  kvServer.close();
});

async function call(method, path, body, { token, origin, headers = {} } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(origin ? { origin } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
}

let n = 0;
const fresh = () => `reader${++n}@example.com`;
const signUp = async (email = fresh(), password = 'correct horse') => {
  const r = await call('POST', '/api/auth/signup', { email, password });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return { email, password, token: r.body.token, uid: r.body.user.uid };
};
const tokenFromMail = (m) => /token=([\w.-]+)/.exec(m.text)[1];

test('health says accounts are on and whether email works', async () => {
  const r = await call('GET', '/api/health');
  assert.deepEqual(r.body, { ok: true, accounts: true, email: true });
});

test('sign up returns a session and never stores the password itself', async () => {
  const a = await signUp('Nadine@Example.com', 'my long password');
  assert.ok(a.token);
  const stored = JSON.stringify([...kv.values()]);
  assert.ok(!stored.includes('my long password'));
  assert.ok(stored.includes('scrypt$'));
  const me = await call('GET', '/api/auth/me', null, { token: a.token });
  assert.deepEqual(me.body.user, { uid: a.uid, email: 'nadine@example.com', emailVerified: false });
});

test('sign up refuses bad input with the codes the app understands', async () => {
  const dup = await signUp();
  assert.equal((await call('POST', '/api/auth/signup', { email: dup.email.toUpperCase(), password: 'another one 1' })).body.error.code, 'auth/email-already-in-use');
  assert.equal((await call('POST', '/api/auth/signup', { email: fresh(), password: 'short' })).body.error.code, 'auth/weak-password');
  assert.equal((await call('POST', '/api/auth/signup', { email: 'nope', password: 'long enough 1' })).body.error.code, 'auth/invalid-email');
  assert.equal((await call('POST', '/api/auth/signup', { email: fresh() })).status, 400);
});

test('sign in works, and a wrong password or unknown email gets the same answer', async () => {
  const a = await signUp();
  const ok = await call('POST', '/api/auth/signin', { email: a.email, password: a.password });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.uid, a.uid);
  const wrong = await call('POST', '/api/auth/signin', { email: a.email, password: 'wrong password' });
  const unknown = await call('POST', '/api/auth/signin', { email: fresh(), password: 'whatever it is' });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.body, unknown.body);
  assert.equal(wrong.body.error.code, 'auth/invalid-credential');
});

test('tokens: tampered, missing and expired ones are refused', async () => {
  const a = await signUp();
  const [body, sig] = a.token.split('.');
  assert.equal((await call('GET', '/api/auth/me', null, { token: `${body}.${sig.slice(0, -2)}xx` })).status, 401);
  assert.equal((await call('GET', '/api/auth/me')).status, 401);
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url')), uid: 'someone-else' })).toString('base64url');
  assert.equal((await call('GET', '/api/auth/me', null, { token: `${forged}.${sig}` })).status, 401);
  const before = clock;
  clock += 31 * 24 * 3600_000;
  assert.equal((await call('GET', '/api/auth/me', null, { token: a.token })).status, 401);
  clock = before;
  assert.equal((await call('GET', '/api/auth/me', null, { token: a.token })).status, 200);
});

test('profile: starts empty, merges updates, and belongs to one user', async () => {
  const a = await signUp();
  const b = await signUp();
  assert.deepEqual((await call('GET', '/api/profile', null, { token: a.token })).body.profile, {});
  await call('PUT', '/api/profile', { name: 'Nadine', lastBook: 'JHN', lastChapter: 3, lastVerse: 16, updatedAt: 1000 }, { token: a.token });
  const put = await call('PUT', '/api/profile', { textSize: 'large', theme: 'dark', prefsUpdatedAt: 2000 }, { token: a.token });
  assert.deepEqual(put.body.profile, { name: 'Nadine', lastBook: 'JHN', lastChapter: 3, lastVerse: 16, updatedAt: 1000, textSize: 'large', theme: 'dark', prefsUpdatedAt: 2000 });
  assert.deepEqual((await call('GET', '/api/profile', null, { token: a.token })).body.profile, put.body.profile);
  assert.deepEqual((await call('GET', '/api/profile', null, { token: b.token })).body.profile, {});
  assert.equal((await call('GET', '/api/profile')).status, 401);
  assert.equal((await call('PUT', '/api/profile', { name: 'x' })).status, 401);
});

test('profile: bad values and unknown fields are refused', async () => {
  const a = await signUp();
  const put = (body) => call('PUT', '/api/profile', body, { token: a.token });
  for (const bad of [{ admin: true }, { name: 'x'.repeat(41) }, { lastBook: 'john' }, { lastChapter: 0 }, { lastChapter: 1.5 }, { lastVerse: 999 }, { textSize: 'huge' }, { theme: 'blue' }, { updatedAt: 'now' }, { updatedAt: -1 }]) {
    assert.equal((await put(bad)).status, 400, JSON.stringify(bad));
  }
  const far = await put({ updatedAt: clock + 10 * 24 * 3600_000 });
  assert.ok(far.body.profile.updatedAt <= clock + 5 * 60_000 + 1, 'a clock far in the future is capped');
});

test('forgot password: emails a one-use link, changes the password, signs out old sessions', async () => {
  const a = await signUp();
  mail.length = 0;
  assert.deepEqual((await call('POST', '/api/auth/reset', { email: a.email, returnTo: 'https://pages.example.org/Bible/' })).body, { ok: true });
  assert.equal(mail.length, 1);
  assert.equal(mail[0].to, a.email);
  assert.match(mail[0].text, /^.*https:\/\/pages\.example\.org\/Bible\/#\/reset\?token=/m);
  const token = tokenFromMail(mail[0]);
  assert.equal((await call('POST', '/api/auth/reset/confirm', { token, password: 'short' })).body.error.code, 'auth/weak-password');
  const done = await call('POST', '/api/auth/reset/confirm', { token, password: 'a brand new password' });
  assert.equal(done.status, 200);
  assert.equal(done.body.user.emailVerified, true);
  assert.equal((await call('POST', '/api/auth/signin', { email: a.email, password: a.password })).status, 401);
  assert.equal((await call('POST', '/api/auth/signin', { email: a.email, password: 'a brand new password' })).status, 200);
  assert.equal((await call('GET', '/api/auth/me', null, { token: a.token })).status, 401, 'the old session is signed out');
  assert.equal((await call('GET', '/api/auth/me', null, { token: done.body.token })).status, 200);
  assert.equal((await call('POST', '/api/auth/reset/confirm', { token, password: 'yet another password' })).body.error.code, 'auth/invalid-action-code', 'link works once');
});

test('forgot password: unknown email gets the same answer and no email; links only point at allowed sites', async () => {
  mail.length = 0;
  assert.deepEqual((await call('POST', '/api/auth/reset', { email: fresh() })).body, { ok: true });
  assert.equal(mail.length, 0);
  const a = await signUp();
  mail.length = 0;
  await call('POST', '/api/auth/reset', { email: a.email, returnTo: 'https://evil.example.net/phish/' });
  assert.match(mail[0].text, /https:\/\/app\.example\.com\/#\/reset\?token=/);
  assert.ok(!mail[0].text.includes('evil.example.net'));
});

test('forgot password: expired links are refused, and without email set up it says so', async () => {
  const a = await signUp();
  mail.length = 0;
  await call('POST', '/api/auth/reset', { email: a.email });
  const token = tokenFromMail(mail[0]);
  const before = clock;
  clock += 2 * 3600_000;
  assert.equal((await call('POST', '/api/auth/reset/confirm', { token, password: 'a brand new password' })).status, 400);
  clock = before;
  mailerOn = false;
  const r = await call('POST', '/api/auth/reset', { email: a.email });
  assert.equal(r.status, 501);
  assert.equal(r.body.error.code, 'email/not-configured');
  assert.equal((await call('GET', '/api/health')).body.email, false);
  mailerOn = true;
});

test('verification email confirms the address', async () => {
  mail.length = 0;
  const a = await signUp();
  await new Promise((r) => setTimeout(r, 20));
  const verify = mail.find((m) => m.to === a.email && /confirm your .* email/i.test(m.subject));
  assert.ok(verify, 'a verification email was sent');
  assert.equal((await call('POST', '/api/auth/verify', { token: 'garbage' })).status, 400);
  assert.equal((await call('POST', '/api/auth/verify', { token: tokenFromMail(verify) })).status, 200);
  assert.equal((await call('GET', '/api/auth/me', null, { token: a.token })).body.user.emailVerified, true);
});

test('CORS: only allowed sites may call from a browser', async () => {
  const ok = await call('GET', '/api/health', null, { origin: 'https://pages.example.org' });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://pages.example.org');
  const no = await call('GET', '/api/health', null, { origin: 'https://evil.example.net' });
  assert.equal(no.headers.get('access-control-allow-origin'), null);
  const pre = await call('OPTIONS', '/api/profile', null, { origin: 'https://pages.example.org' });
  assert.equal(pre.status, 204);
  assert.match(pre.headers.get('access-control-allow-headers'), /Authorization/);
});

test('too many wrong passwords in a row are slowed down', async () => {
  const a = await signUp();
  let last;
  for (let i = 0; i < 9; i++) last = await call('POST', '/api/auth/signin', { email: a.email, password: `wrong guess ${i}` });
  assert.equal(last.status, 429);
  assert.equal(last.body.error.code, 'auth/too-many-requests');
});

test('unknown paths and bad bodies get clean errors', async () => {
  assert.equal((await call('GET', '/api/nope')).status, 404);
  const res = await fetch(`${base}/api/auth/signin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{not json' });
  assert.equal(res.status, 400);
  const big = await fetch(`${base}/api/auth/signin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'x'.repeat(40_000) }) });
  assert.equal(big.status, 413);
});

test('when MasterAPI is unreachable the app gets a clear 502, not a crash', async () => {
  const api = createApi({
    store: { get: async () => { throw new Error('down'); }, put: async () => { throw new Error('down'); } },
    mailer: { enabled: false, send: async () => {} },
    secret: SECRET,
    log: { warn() {}, error() {} },
  });
  const s = createServer((req, res) => api(req, res));
  const url = await listen(s);
  const r = await fetch(`${url}/api/auth/signin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co', password: 'password 123' }) });
  assert.equal(r.status, 502);
  assert.equal((await r.json()).error.code, 'server/storage-unavailable');
  s.close();
});
