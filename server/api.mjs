// The accounts and saved-place API. People, passwords and saved data live in MasterAPI; this server holds the app key
// and is the only thing that talks to it, so the browser never sees the key.
//   GET  /api/health                health and what is switched on
//   POST /api/auth/signup           { email, password }                 -> { token, user }
//   POST /api/auth/signin           { email, password }                 -> { token, user }
//   GET  /api/auth/me               (Bearer token)                      -> { user }
//   POST /api/auth/reset            { email }                           -> { ok }   (MasterAPI emails a 6-digit code)
//   POST /api/auth/reset/confirm    { email, code, password }           -> { token, user }
//   GET  /api/profile               (Bearer token)                      -> { profile }
//   PUT  /api/profile               (Bearer token) { ...fields }        -> { profile }
import { createHash } from 'node:crypto';
import { MasterError } from './masterapi.mjs';
import { createLimiter } from './ratelimit.mjs';

const normalizeEmail = (e) => String(e ?? '').trim().toLowerCase();
const validEmail = (e) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const sha256 = (s) => createHash('sha256').update(s).digest('hex');

const MINUTE = 60_000;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 200;
const MAX_BODY = 16 * 1024;

class HttpError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

const originOf = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

/** The fields a profile may hold, and what each may contain. Anything else is refused. */
export function cleanProfile(input, now = Date.now()) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new HttpError(400, 'profile/invalid', 'Send an object');
  const out = {};
  const bad = (field) => new HttpError(400, 'profile/invalid', `Bad value for ${field}`);
  const time = (v, field) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw bad(field);
    return Math.min(Math.floor(v), now + 5 * MINUTE); // a wrong clock must not freeze "newest wins"
  };
  for (const [k, v] of Object.entries(input)) {
    switch (k) {
      case 'name':
        if (typeof v !== 'string' || v.length > 40) throw bad(k);
        out.name = v;
        break;
      case 'lastBook':
        if (typeof v !== 'string' || !/^[0-9A-Z]{3}$/.test(v)) throw bad(k);
        out.lastBook = v;
        break;
      case 'lastChapter':
        if (!Number.isInteger(v) || v < 1 || v > 150) throw bad(k);
        out.lastChapter = v;
        break;
      case 'lastVerse':
        if (!Number.isInteger(v) || v < 1 || v > 200) throw bad(k);
        out.lastVerse = v;
        break;
      case 'updatedAt':
      case 'prefsUpdatedAt':
        out[k] = time(v, k);
        break;
      case 'textSize':
        if (!['small', 'medium', 'large'].includes(v)) throw bad(k);
        out.textSize = v;
        break;
      case 'theme':
        if (!['light', 'dark'].includes(v)) throw bad(k);
        out.theme = v;
        break;
      default:
        throw new HttpError(400, 'profile/invalid', `Unknown field ${k}`);
    }
  }
  return out;
}

export function createApi({ master, allowedOrigins = [], trustProxy = false, ipLimit = 40, now = () => Date.now(), log = console }) {
  const profileKey = (uid) => `bible-profile-${uid}`;
  const corsOrigins = new Set(allowedOrigins.map(originOf).filter(Boolean));

  const perIp = createLimiter(ipLimit, 15 * MINUTE, now);
  const signinPerEmail = createLimiter(8, 15 * MINUTE, now);
  const resetPerEmail = createLimiter(3, 60 * MINUTE, now);
  const resetPerIp = createLimiter(10, 60 * MINUTE, now);
  const codeTries = createLimiter(5, 15 * MINUTE, now);

  const uidOf = (u) => String(u.id ?? u._id ?? u.uid ?? sha256(normalizeEmail(u.email)));
  const publicUser = (u) => ({ uid: uidOf(u), email: normalizeEmail(u.email) });

  const checkPasswordRule = (password) => {
    if (typeof password !== 'string' || password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
      throw new HttpError(400, 'auth/weak-password', 'Password must be at least 8 characters');
    }
  };

  /** Turns what MasterAPI said into the codes the app understands. Anything unexpected becomes a 502. */
  const fromMaster = (e, kind) => {
    if (!(e instanceof MasterError)) return e;
    const text = e.message.toLowerCase();
    if (kind === 'signup') {
      if (e.status === 409 || /already|exist|registered|taken|in use/.test(text)) return new HttpError(409, 'auth/email-already-in-use', 'That email is already registered');
      if (e.status === 400 && /password/.test(text)) return new HttpError(400, 'auth/weak-password', 'Password must be at least 8 characters');
      if (e.status === 400 && /email/.test(text)) return new HttpError(400, 'auth/invalid-email', 'Enter a valid email address');
    }
    if (kind === 'signin' && [400, 401, 403, 404].includes(e.status)) return new HttpError(401, 'auth/invalid-credential', 'Wrong email or password');
    return e;
  };

  async function requireUser(req) {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    const user = m ? await master.me(m[1]) : null;
    if (!user) throw new HttpError(401, 'auth/unauthenticated', 'Please sign in again');
    return user;
  }

  function clientIp(req) {
    if (trustProxy) {
      const parts = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length) return parts[parts.length - 1]; // the address our own proxy saw
    }
    return req.socket.remoteAddress || 'unknown';
  }

  function send(res, status, body, headers = {}) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
    res.end(JSON.stringify(body));
  }

  async function readBody(req) {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) throw new HttpError(413, 'request/too-large', 'Request too large');
      chunks.push(c);
    }
    if (!size) return {};
    try {
      const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      return v && typeof v === 'object' ? v : {};
    } catch {
      throw new HttpError(400, 'request/bad-json', 'Bad JSON');
    }
  }

  const routes = {
    'GET /api/health': async () => ({ ok: true, accounts: true, email: master.canResetPassword }),

    'POST /api/auth/signup': async (req, body) => {
      const email = normalizeEmail(body.email);
      if (!validEmail(email)) throw new HttpError(400, 'auth/invalid-email', 'Enter a valid email address');
      checkPasswordRule(body.password);
      try {
        const r = await master.register(email, body.password);
        return { token: r.token, user: publicUser(r.user ?? { email }) };
      } catch (e) {
        throw fromMaster(e, 'signup');
      }
    },

    'POST /api/auth/signin': async (req, body) => {
      const email = normalizeEmail(body.email);
      if (!signinPerEmail.hit(email)) throw new HttpError(429, 'auth/too-many-requests', 'Too many tries');
      if (!validEmail(email) || typeof body.password !== 'string' || !body.password) throw new HttpError(401, 'auth/invalid-credential', 'Wrong email or password');
      try {
        const r = await master.login(email, body.password);
        signinPerEmail.reset(email);
        return { token: r.token, user: publicUser(r.user ?? { email }) };
      } catch (e) {
        throw fromMaster(e, 'signin');
      }
    },

    'GET /api/auth/me': async (req) => ({ user: publicUser(await requireUser(req)) }),

    'POST /api/auth/reset': async (req, body) => {
      if (!master.canResetPassword) throw new HttpError(501, 'email/not-configured', 'Password reset isn’t set up on this site yet');
      const email = normalizeEmail(body.email);
      if (!validEmail(email)) throw new HttpError(400, 'auth/invalid-email', 'Enter a valid email address');
      if (!resetPerEmail.hit(email) || !resetPerIp.hit(clientIp(req))) throw new HttpError(429, 'auth/too-many-requests', 'Too many tries');
      await master.otpSend(email);
      return { ok: true };
    },

    'POST /api/auth/reset/confirm': async (req, body) => {
      if (!master.canResetPassword) throw new HttpError(501, 'email/not-configured', 'Password reset isn’t set up on this site yet');
      const email = normalizeEmail(body.email);
      if (!validEmail(email)) throw new HttpError(400, 'auth/invalid-email', 'Enter a valid email address');
      checkPasswordRule(body.password);
      if (!codeTries.hit(email)) throw new HttpError(429, 'auth/too-many-requests', 'Too many tries');
      if (!/^\d{4,8}$/.test(String(body.code ?? '')) || !(await master.otpVerify(email, String(body.code)))) {
        throw new HttpError(400, 'auth/invalid-action-code', 'That code is wrong or has expired');
      }
      await master.setPassword(email, body.password);
      codeTries.reset(email);
      const r = await master.login(email, body.password);
      return { token: r.token, user: publicUser(r.user ?? { email }) };
    },

    'GET /api/profile': async (req) => {
      const user = await requireUser(req);
      return { profile: (await master.kvGet(profileKey(uidOf(user)))) ?? {} };
    },

    'PUT /api/profile': async (req, body) => {
      const user = await requireUser(req);
      const fields = cleanProfile(body, now());
      const key = profileKey(uidOf(user));
      const merged = { ...((await master.kvGet(key)) ?? {}), ...fields };
      await master.kvPut(key, merged);
      return { profile: merged };
    },
  };

  /** Handles /api/* requests. Returns false for anything else so the caller can serve the website. */
  return async function handle(req, res) {
    const url = new URL(req.url || '/', 'http://x');
    if (!url.pathname.startsWith('/api/')) return false;

    const origin = req.headers.origin;
    const cors = {};
    if (origin && corsOrigins.has(origin)) {
      cors['Access-Control-Allow-Origin'] = origin;
      cors['Vary'] = 'Origin';
      cors['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
      cors['Access-Control-Allow-Methods'] = 'GET, POST, PUT, OPTIONS';
      cors['Access-Control-Max-Age'] = '600';
    }
    if (req.method === 'OPTIONS') {
      send(res, 204, {}, cors);
      return true;
    }
    const route = routes[`${req.method} ${url.pathname}`];
    try {
      if (!route) throw new HttpError(404, 'request/not-found', 'Not found');
      if (url.pathname.startsWith('/api/auth/') && !perIp.hit(clientIp(req))) throw new HttpError(429, 'auth/too-many-requests', 'Too many tries');
      const body = req.method === 'GET' ? {} : await readBody(req);
      send(res, 200, await route(req, body), cors);
    } catch (e) {
      if (e instanceof HttpError) send(res, e.status, { error: { code: e.code, message: e.message } }, cors);
      else {
        log.error('[api]', e);
        send(res, 502, { error: { code: 'server/storage-unavailable', message: 'The saved data could not be reached. Try again in a moment.' } }, cors);
      }
    }
    return true;
  };
}
