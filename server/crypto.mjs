import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');
export const normalizeEmail = (e) => String(e ?? '').trim().toLowerCase();
export const validEmail = (e) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

const COST = { N: 16384, r: 8, p: 1 };

/** Passwords are never stored; only a salted scrypt hash is: scrypt$salt$hash. */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 32, COST);
  return `scrypt$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export async function checkPassword(password, stored) {
  const [kind, salt, hash] = String(stored).split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const actual = await scryptAsync(password, Buffer.from(salt, 'base64url'), expected.length, COST);
  return timingSafeEqual(actual, expected);
}

const encode = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

/** Signed, expiring tokens: base64url(payload).signature. No database lookup is needed to check one. */
export function signToken(secret, payload, ttlMs, now = Date.now()) {
  const body = encode({ ...payload, exp: now + ttlMs });
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

export function readToken(secret, token, kind, now = Date.now()) {
  if (typeof token !== 'string') return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const good = createHmac('sha256', secret).update(body).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== good.length || !timingSafeEqual(given, good)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.t === kind && typeof p.exp === 'number' && p.exp > now ? p : null;
  } catch {
    return null;
  }
}

/** Ties tokens to the current password, so changing it signs out old sessions and used reset links. */
export const passwordStamp = (passwordHash) => sha256(passwordHash).slice(0, 12);
export const newId = () => `u${randomBytes(12).toString('hex')}`;
