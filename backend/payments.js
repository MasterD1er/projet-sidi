/**
 * SIDI-CAM — Passerelle de paiement FCFA (XAF) multi-opérateurs
 * Supporte :
 *   - 'sandbox'  : passerelle locale réaliste (MTN MoMo, Orange Money, Visa, Virement)
 *   - 'notchpay' : API NotchPay Cameroun/CEMAC (NOTCHPAY_PUBLIC_KEY + NOTCHPAY_HASH)
 *   - 'cinetpay' : API CinetPay CEMAC/UEMOA (CINETPAY_API_KEY + CINETPAY_SITE_ID + CINETPAY_SECRET_KEY)
 * Master Design SARL — Yaoundé, Cameroun
 */
const crypto = require('crypto');
const { CHANNEL_LABELS, CURRENCY } = require('../src/config/pricing');

const PROVIDER = (process.env.PAYMENT_PROVIDER || 'sandbox').toLowerCase();
const WEBHOOK_SECRET =
  process.env.PAYMENT_WEBHOOK_SECRET ||
  process.env.NOTCHPAY_HASH ||
  'sidicam-fcfa-webhook-dev-secret-2026';

function getChannelLabel(channel) {
  return CHANNEL_LABELS[channel] || CHANNEL_LABELS.mtn_momo;
}

function normalizeProviderChannel(rawChannel) {
  const s = String(rawChannel || '').trim().toLowerCase();
  if (!s) return null;
  if (CHANNEL_LABELS[s]) return s;
  if (s.includes('mtn') || s.includes('momo')) return 'mtn_momo';
  if (s.includes('orange') || s.includes('om')) return 'orange_money';
  if (s.includes('card') || s.includes('visa') || s.includes('master')) return 'card';
  if (s.includes('bank') || s.includes('virement') || s.includes('transfer')) return 'bank';
  return null;
}

function normalizeProviderOutcome(rawStatus, rawEvent) {
  const s = String(rawStatus || '').trim().toLowerCase();
  const ev = String(rawEvent || '').trim().toLowerCase();
  if (
    s === 'paid' ||
    s === 'complete' ||
    s === 'completed' ||
    s === 'success' ||
    s === 'accepted' ||
    s === '00' ||
    ev === 'payment.complete'
  ) {
    return 'paid';
  }
  if (s === 'cancelled' || s === 'canceled' || s === 'expired' || ev === 'payment.canceled') {
    return 'cancelled';
  }
  if (s === 'pending' || s === 'processing') {
    return 'pending';
  }
  return 'failed';
}

function hmacHex(secret, rawBody) {
  return crypto
    .createHmac('sha256', String(secret || ''))
    .update(typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody))
    .digest('hex');
}

function timingSafeHexEqual(received, expected) {
  if (!received || !expected) return false;
  const a = Buffer.from(String(received).trim().toLowerCase(), 'utf8');
  const b = Buffer.from(String(expected).trim().toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signWebhookPayload(rawBody, secretOverride) {
  return hmacHex(secretOverride || WEBHOOK_SECRET, rawBody);
}

function verifyWebhookSignature(rawBody, signatureHeader, secretOverride) {
  if (!signatureHeader) return false;
  const candidates = [];
  if (secretOverride) {
    candidates.push(secretOverride);
  } else {
    candidates.push(WEBHOOK_SECRET);
    if (process.env.NOTCHPAY_HASH && process.env.NOTCHPAY_HASH !== WEBHOOK_SECRET) {
      candidates.push(process.env.NOTCHPAY_HASH);
    }
    if (process.env.CINETPAY_SECRET_KEY) {
      candidates.push(process.env.CINETPAY_SECRET_KEY);
    }
  }
  return candidates.some((sec) => timingSafeHexEqual(signatureHeader, hmacHex(sec, rawBody)));
}

/**
 * Parse un payload webhook JSON ou application/x-www-form-urlencoded (utilisé par CinetPay).
 */
function parseWebhookBody(rawBody, contentType) {
  const ct = String(contentType || '').toLowerCase();
  const text = String(rawBody || '').trim();
  if (!text) return {};
  if (ct.includes('application/x-www-form-urlencoded') || (!text.startsWith('{') && text.includes('='))) {
    const params = new URLSearchParams(text);
    const out = {};
    for (const [k, v] of params.entries()) out[k] = v;
    return out;
  }
  return JSON.parse(text);
}

/**
 * Vérification serveur-à-serveur d'une transaction auprès de CinetPay ou NotchPay.
 */
async function verifyGatewayTransaction(paymentId, providerOverride) {
  const prov = String(providerOverride || PROVIDER).toLowerCase();

  if (prov === 'cinetpay' && process.env.CINETPAY_API_KEY && process.env.CINETPAY_SITE_ID) {
    const res = await fetch('https://api-checkout.cinetpay.com/v2/payment/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apikey: process.env.CINETPAY_API_KEY,
        site_id: process.env.CINETPAY_SITE_ID,
        transaction_id: paymentId,
      }),
    });
    const data = await res.json().catch(() => ({}));
    const status = data && data.data ? data.data.status : '';
    return {
      verified: res.ok && (data.code === '00' || Boolean(status)),
      outcome: normalizeProviderOutcome(status || data.code),
      channel: normalizeProviderChannel(data && data.data ? data.data.payment_method : ''),
      providerRef: (data && data.data && data.data.operator_id) || paymentId,
      raw: data,
    };
  }

  if (prov === 'notchpay' && process.env.NOTCHPAY_PUBLIC_KEY) {
    const res = await fetch(`https://api.notchpay.co/payments/${encodeURIComponent(paymentId)}`, {
      method: 'GET',
      headers: {
        Authorization: process.env.NOTCHPAY_PUBLIC_KEY,
        Accept: 'application/json',
      },
    });
    const data = await res.json().catch(() => ({}));
    const tx = (data && data.transaction) || {};
    return {
      verified: res.ok && Boolean(tx.status),
      outcome: normalizeProviderOutcome(tx.status),
      channel: normalizeProviderChannel(tx.payment_method || tx.channel),
      providerRef: tx.reference || paymentId,
      raw: data,
    };
  }

  return { verified: false, outcome: 'pending', channel: null, providerRef: '' };
}

/**
 * Normalise et vérifie un webhook entrant (Sandbox, NotchPay ou CinetPay).
 */
async function parseAndVerifyIncomingWebhook(req, rawBody) {
  const headers = req.headers || {};
  const payload = parseWebhookBody(rawBody, headers['content-type']);

  // 1. Format CinetPay (cpm_trans_id + vérification serveur-à-serveur ou HMAC x-token)
  if (payload.cpm_trans_id) {
    const paymentId = String(payload.cpm_trans_id).trim();
    const xToken = headers['x-token'] || headers['x-sidicam-signature'] || '';
    const sigOk = xToken ? verifyWebhookSignature(rawBody, xToken) : false;

    if (!sigOk && process.env.CINETPAY_API_KEY && process.env.CINETPAY_SITE_ID) {
      const remote = await verifyGatewayTransaction(paymentId, 'cinetpay');
      if (!remote.verified) {
        return { ok: false, status: 401, error: 'Vérification CinetPay échouée.' };
      }
      return {
        ok: true,
        provider: 'cinetpay',
        paymentId,
        outcome: remote.outcome,
        channel: remote.channel || normalizeProviderChannel(payload.payment_method),
        providerRef: remote.providerRef || payload.cpm_payid || paymentId,
      };
    }

    if (!sigOk) {
      return { ok: false, status: 401, error: 'Signature webhook CinetPay invalide.' };
    }

    return {
      ok: true,
      provider: 'cinetpay',
      paymentId,
      outcome: normalizeProviderOutcome(payload.cpm_result || payload.status),
      channel: normalizeProviderChannel(payload.payment_method),
      providerRef: payload.cpm_payid || paymentId,
    };
  }

  // 2. Format NotchPay ou Sandbox interne (HMAC-SHA256 obligatoire)
  const sig = headers['x-sidicam-signature'] || headers['x-notch-signature'] || '';
  if (!verifyWebhookSignature(rawBody, sig)) {
    return { ok: false, status: 401, error: 'Signature webhook invalide.' };
  }

  // NotchPay place notre référence PAY-... dans data.merchant_reference (et sa référence interne dans data.reference)
  const isNotch = Boolean(headers['x-notch-signature'] || (payload.event && String(payload.event).startsWith('payment.')));
  const paymentId =
    payload.paymentId ||
    (payload.data && payload.data.merchant_reference) ||
    payload.merchant_reference ||
    payload.reference ||
    (payload.data && payload.data.reference) ||
    '';

  if (!paymentId) {
    return { ok: false, status: 400, error: 'Référence paiement manquante.' };
  }

  const outcome = normalizeProviderOutcome(
    payload.status || payload.outcome || (payload.data && payload.data.status),
    payload.event
  );
  const channel = normalizeProviderChannel(
    payload.channel ||
      (payload.data && (payload.data.payment_method || payload.data.channel))
  );
  const providerRef =
    payload.providerRef ||
    (payload.data && payload.data.reference) ||
    payload.reference ||
    '';

  return {
    ok: true,
    provider: isNotch ? 'notchpay' : 'sandbox',
    paymentId: String(paymentId).trim(),
    outcome,
    channel,
    providerRef: String(providerRef).trim(),
  };
}

/**
 * Initialise une transaction auprès de l'opérateur configuré.
 */
async function initializeGatewayPayment(paymentRecord, baseUrl) {
  if (PROVIDER === 'notchpay' && process.env.NOTCHPAY_PUBLIC_KEY) {
    const res = await fetch('https://api.notchpay.co/payments/initialize', {
      method: 'POST',
      headers: {
        Authorization: process.env.NOTCHPAY_PUBLIC_KEY,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        amount: paymentRecord.amount,
        currency: CURRENCY.primaryIso,
        reference: paymentRecord.id,
        description: `Commande SIDI-CAM (${paymentRecord.orderIds.join(', ')})`,
        customer: {
          name: paymentRecord.customerName,
          email: paymentRecord.customerEmail || 'client@sidicam.cm',
          phone: paymentRecord.customerPhone,
        },
        callback: `${baseUrl}/payment.html?tx=${encodeURIComponent(paymentRecord.id)}`,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.authorization_url) {
      throw new Error(data.message || 'Échec initialisation NotchPay');
    }
    return {
      provider: 'notchpay',
      providerRef: (data.transaction && data.transaction.reference) || paymentRecord.id,
      checkoutUrl: data.authorization_url,
    };
  }

  if (PROVIDER === 'cinetpay' && process.env.CINETPAY_API_KEY && process.env.CINETPAY_SITE_ID) {
    const res = await fetch('https://api-checkout.cinetpay.com/v2/payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apikey: process.env.CINETPAY_API_KEY,
        site_id: process.env.CINETPAY_SITE_ID,
        transaction_id: paymentRecord.id,
        amount: paymentRecord.amount,
        currency: CURRENCY.primaryIso,
        description: `Dossier SIDI-CAM ${paymentRecord.orderIds.join(', ')}`,
        notify_url: `${baseUrl}/api/payments/webhook`,
        return_url: `${baseUrl}/payment.html?tx=${encodeURIComponent(paymentRecord.id)}`,
        channels: 'ALL',
        customer_name: paymentRecord.customerName,
        customer_phone_number: paymentRecord.customerPhone,
        customer_email: paymentRecord.customerEmail || 'client@sidicam.cm',
        customer_city: paymentRecord.customerCity || 'Yaoundé',
        customer_country: 'CM',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !(data.data && data.data.payment_url)) {
      throw new Error(data.description || 'Échec initialisation CinetPay');
    }
    return {
      provider: 'cinetpay',
      providerRef: data.data.payment_token || paymentRecord.id,
      checkoutUrl: data.data.payment_url,
    };
  }

  // Default: local sandbox gateway (works offline with exact same signed webhook pipeline)
  return {
    provider: 'sandbox',
    providerRef: `SBX-${paymentRecord.id}`,
    checkoutUrl: `payment.html?tx=${encodeURIComponent(paymentRecord.id)}`,
  };
}

module.exports = {
  PROVIDER,
  CHANNEL_LABELS,
  getChannelLabel,
  normalizeProviderChannel,
  normalizeProviderOutcome,
  signWebhookPayload,
  verifyWebhookSignature,
  parseWebhookBody,
  parseAndVerifyIncomingWebhook,
  verifyGatewayTransaction,
  initializeGatewayPayment,
};
