// The accounts and saved-place API. Everything is stored in MasterAPI (key/value); this server holds the key.
//   GET  /api/health                health and what is switched on
//   POST /api/auth/signup           { email, password }            -> { token, user }
//   POST /api/auth/signin           { email, password }            -> { token, user }
//   GET  /api/auth/me               (Bearer token)                 -> { user }
//   POST /api/auth/reset            { email }                      -> { ok }      (emails a reset link)
//   POST /api/auth/reset/confirm    { token, password }            -> { token, user }
//   POST /api/auth/verify           { token }                      -> { ok }      (from the verification email)
//   GET  /api/profile               (Bearer token)                 -> { profile }
//   PUT  /api/profile               (Bearer token) { ...fields }   -> { profile }
import { checkPassword, hashPassword, newId, normalizeEmail, passwordStamp, readToken, sha256, signToken, validEmail } from './crypto.mjs';
import { createLimiter } from './ratelimit.mjs';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const SESSION_MS = 30 * DAY;
const RESET_MS = 60 * MINUTE;
const VERIFY_MS = 7 * DAY;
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

export function createApi({
  store,
  mailer,
  secret,
  appUrl = '',
  allowedOrigins = [],
  trustProxy = false,
  now = () => Date.now(),
  appName = 'Daily Bible',
  log = console,
}) {
  const userKey = (emailHash) => `bible-user-${emailHash}`;
  const profileKey = (uid) => `bible-profile-${uid}`;
  const corsOrigins = new Set([appUrl, ...allowedOrigins].map(originOf).filter(Boolean));

  const perIp = createLimiter(40, 15 * MINUTE, now);
  const signinPerEmail = createLimiter(8, 15 * MINUTE, now);
  const resetPerEmail = createLimiter(3, 60 * MINUTE, now);
  const resetPerIp = createLimiter(10, 60 * MINUTE, now);
  let dummyHash; // so an unknown email takes as long to refuse as a wrong password does

  const publicUser = (u) => ({ uid: u.uid, email: u.email, emailVerified: Boolean(u.emailVerified) });
  const sessionFor = (u) => signToken(secret, { t: 'session', uid: u.uid, k: sha256(u.email), fp: passwordStamp(u.passwordHash) }, SESSION_MS, now());

  async function userFromPayload(p) {
    if (!p) return null;
    const user = await store.get(userKey(p.k));
    return user && user.uid === p.uid && passwordStamp(user.passwordHash) === p.fp ? user : null;
  }

  async function requireUser(req) {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    const user = m ? await userFromPayload(readToken(secret, m[1], 'session', now())) : null;
    if (!user) throw new HttpError(401, 'auth/unauthenticated', 'Please sign in again');
    return user;
  }

  /** Where links in emails point. Only our own site (or an allowed one) is ever used, so nobody can get us to email a link to their site. */
  function linkBase(returnTo) {
    let base = appUrl;
    if (returnTo) {
      try {
        const u = new URL(returnTo);
        if (corsOrigins.has(u.origin)) base = `${u.origin}${u.pathname}`;
      } catch {
        /* ignore a bad returnTo */
      }
    }
    return base ? (base.endsWith('/') ? base : `${base}/`) : null;
  }

  async function mailLink(user, kind, returnTo) {
    if (!mailer.enabled) return;
    const base = linkBase(returnTo);
    if (!base) return log.warn('[mail] Not sent: set APP_URL to the address of the site so links in emails know where to point.');
    const stamp = passwordStamp(user.passwordHash);
    const payload = { t: kind, uid: user.uid, k: sha256(user.email), fp: stamp };
    const token = signToken(secret, payload, kind === 'reset' ? RESET_MS : VERIFY_MS, now());
    const link = `${base}#/${kind === 'reset' ? 'reset' : 'verify'}?token=${token}`;
    const text =
      kind === 'reset'
        ? `Someone asked to reset the password for your ${appName} account.\n\nChoose a new password here (the link works for one hour):\n${link}\n\nIf this wasn't you, ignore this email and your password stays the same.\n`
        : `Welcome to ${appName}! Please confirm your email address:\n${link}\n\nIf you didn't create an account, ignore this email.\n`;
    await mailer.send({ to: user.email, subject: kind === 'reset' ? `Reset your ${appName} password` : `Confirm your ${appName} email`, text });
  }

  const checkPasswordRule = (password) => {
    if (typeof password !== 'string' || password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
      throw new HttpError(400, 'auth/weak-password', 'Password must be at least 8 characters');
    }
  };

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
    'GET /api/health': async () => ({ ok: true, accounts: true, email: mailer.enabled }),

    'POST /api/auth/signup': async (req, body) => {
      const email = normalizeEmail(body.email);
      if (!validEmail(email)) throw new HttpError(400, 'auth/invalid-email', 'Enter a valid email address');
      checkPasswordRule(body.password);
      if (await store.get(userKey(sha256(email)))) throw new HttpError(409, 'auth/email-already-in-use', 'That email is already registered');
      const user = { uid: newId(), email, passwordHash: await hashPassword(body.password), emailVerified: false, createdAt: now() };
      await store.put(userKey(sha256(email)), user);
      mailLink(user, 'verify', body.returnTo).catch((e) => log.warn('[mail] verification email failed:', e.message));
      return { token: sessionFor(user), user: publicUser(user) };
    },

    'POST /api/auth/signin': async (req, body) => {
      const email = normalizeEmail(body.email);
      if (!signinPerEmail.hit(email)) throw new HttpError(429, 'auth/too-many-requests', 'Too many tries');
      const user = validEmail(email) && typeof body.password === 'string' ? await store.get(userKey(sha256(email))) : null;
      let ok = false;
      if (user) ok = await checkPassword(body.password, user.passwordHash);
      else {
        dummyHash ??= await hashPassword('not-a-real-password');
        await checkPassword(String(body.password ?? ''), dummyHash);
      }
      if (!ok) throw new HttpError(401, 'auth/invalid-credential', 'Wrong email or password');
      signinPerEmail.reset(email);
      return { token: sessionFor(user), user: publicUser(user) };
    },

    'GET /api/auth/me': async (req) => ({ user: publicUser(await requireUser(req)) }),

    'POST /api/auth/reset': async (req, body) => {
      if (!mailer.enabled) throw new HttpError(501, 'email/not-configured', 'Email is not set up on this site');
      const email = normalizeEmail(body.email);
      if (!validEmail(email)) throw new HttpError(400, 'auth/invalid-email', 'Enter a valid email address');
      if (!resetPerEmail.hit(email) || !resetPerIp.hit(clientIp(req))) throw new HttpError(429, 'auth/too-many-requests', 'Too many tries');
      const user = await store.get(userKey(sha256(email)));
      if (user) await mailLink(user, 'reset', body.returnTo).catch((e) => log.warn('[mail] reset email failed:', e.message));
      return { ok: true }; // the same answer whether or not the email has an account
    },

    'POST /api/auth/reset/confirm': async (req, body) => {
      checkPasswordRule(body.password);
      const payload = readToken(secret, body.token, 'reset', now());
      const user = await userFromPayload(payload);
      if (!user) throw new HttpError(400, 'auth/invalid-action-code', 'This reset link has expired or was already used');
      const updated = { ...user, passwordHash: await hashPassword(body.password), emailVerified: true }; // they proved they own the mailbox
      await store.put(userKey(sha256(user.email)), updated);
      return { token: sessionFor(updated), user: publicUser(updated) };
    },

    'POST /api/auth/verify': async (req, body) => {
      const user = await userFromPayload(readToken(secret, body.token, 'verify', now()));
      if (!user) throw new HttpError(400, 'auth/invalid-action-code', 'This link has expired or was already used');
      if (!user.emailVerified) await store.put(userKey(sha256(user.email)), { ...user, emailVerified: true });
      return { ok: true };
    },

    'GET /api/profile': async (req) => {
      const user = await requireUser(req);
      return { profile: (await store.get(profileKey(user.uid))) ?? {} };
    },

    'PUT /api/profile': async (req, body) => {
      const user = await requireUser(req);
      const fields = cleanProfile(body, now());
      const merged = { ...((await store.get(profileKey(user.uid))) ?? {}), ...fields };
      await store.put(profileKey(user.uid), merged);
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
