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

function getVaultKey() {
  return crypto.createHash('sha256').update(String(SIGNING_SECRET)).digest();
}

function encryptStaffPassword(plainPassword) {
  if (!plainPassword) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getVaultKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plainPassword), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1$${iv.toString('hex')}$${tag.toString('hex')}$${encrypted.toString('hex')}`;
}

function decryptStaffPassword(vaultValue) {
  if (!vaultValue || typeof vaultValue !== 'string' || !vaultValue.startsWith('v1$')) {
    return null;
  }
  const parts = vaultValue.split('$');
  if (parts.length !== 4) return null;
  try {
    const [, ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', getVaultKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch (_) {
    return null;
  }
}

module.exports = {
  hashPassword,
  verifyPassword,
  encryptStaffPassword,
  decryptStaffPassword,
  generateSessionToken,
  parseCookies,
  signDeliverableUrl,
  verifyDeliverableSignature,
};
