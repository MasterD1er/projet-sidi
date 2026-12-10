/**
 * SIDI-CAM — Chargeur d'environnement (.env) natif zéro dépendance & garde-fous production
 * Master Design SARL — Yaoundé, Cameroun
 */
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT_DIR, '.env');

const DEFAULT_DEV_SECRETS = new Set([
  '',
  'sidicam-master-design-local-dev-secret-change-in-prod-2026',
  'sidicam-fcfa-webhook-dev-secret-2026',
  'CHANGE_ME_GENERATE_64_HEX_CHARS',
]);

function loadDotEnv(filePath) {
  const target = filePath || ENV_PATH;
  if (!fs.existsSync(target)) return false;
  const raw = fs.readFileSync(target, 'utf8');
  raw.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) return;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  });
  return true;
}

loadDotEnv();

const NODE_ENV = String(process.env.NODE_ENV || 'development').trim().toLowerCase();
const IS_PROD = NODE_ENV === 'production';

const ALLOW_DEMO_LOGIN = (() => {
  const flag = String(process.env.SIDICAM_ALLOW_DEMO_LOGIN || '').trim().toLowerCase();
  if (flag === 'true' || flag === '1') return true;
  if (flag === 'false' || flag === '0') return false;
  return !IS_PROD;
})();

const PUBLIC_BASE_URL = String(process.env.PUBLIC_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

function assertProductionReadiness() {
  if (!IS_PROD) return;
  const errors = [];
  const secret = String(process.env.SIDICAM_SECRET || '').trim();
  const webhookSecret = String(
    process.env.PAYMENT_WEBHOOK_SECRET || process.env.NOTCHPAY_HASH || ''
  ).trim();

  if (DEFAULT_DEV_SECRETS.has(secret) || secret.length < 32) {
    errors.push('SIDICAM_SECRET doit être défini dans .env (minimum 32 caractères aléatoires).');
  }
  if (DEFAULT_DEV_SECRETS.has(webhookSecret) || webhookSecret.length < 24) {
    errors.push('PAYMENT_WEBHOOK_SECRET (ou NOTCHPAY_HASH) doit être défini dans .env (minimum 24 caractères).');
  }
  if (errors.length > 0) {
    throw new Error(
      `[SIDI-CAM Production Guard] Configuration invalide :\n - ${errors.join('\n - ')}`
    );
  }
}

module.exports = {
  ROOT_DIR,
  ENV_PATH,
  NODE_ENV,
  IS_PROD,
  ALLOW_DEMO_LOGIN,
  PUBLIC_BASE_URL,
  loadDotEnv,
  assertProductionReadiness,
};
