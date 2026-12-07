/**
 * SIDI-CAM — Utilitaires cryptographiques (scrypt, sessions, liens signés HMAC)
 * Zéro dépendance externe (Node.js node:crypto natif)
 * Master Design SARL — Yaoundé, Cameroun
 */
const crypto = require('crypto');

const SIGNING_SECRET =
  process.env.SIDICAM_SECRET ||
  'sidicam-master-design-local-dev-secret-change-in-prod-2026';

function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(plainPassword, storedHash) {
  if (!storedHash || !storedHash.startsWith('scrypt$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(String(plainPassword), salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  String(cookieHeader)
    .split(';')
    .forEach((pair) => {
      const idx = pair.indexOf('=');
      if (idx < 0) return;
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (k) out[k] = decodeURIComponent(v);
    });
  return out;
}

function signDeliverableUrl(filename, orderId, ttlSeconds = 900) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${filename}|${orderId}|${exp}`;
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(payload)
    .digest('hex');
  return `/api/deliverables/${encodeURIComponent(filename)}?order=${encodeURIComponent(
    orderId
  )}&exp=${exp}&sig=${sig}`;
}

function verifyDeliverableSignature(filename, orderId, expStr, sigHex) {
  if (!filename || !orderId || !expStr || !sigHex) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const payload = `${filename}|${orderId}|${exp}`;
  const expected = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(payload)
    .digest('hex');
  const a = Buffer.from(String(sigHex), 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  parseCookies,
  signDeliverableUrl,
  verifyDeliverableSignature,
};
