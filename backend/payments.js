/**
 * SIDI-CAM — Passerelle de paiement FCFA (XAF) multi-opérateurs
 * Supporte :
 *   - 'sandbox'  : passerelle locale réaliste (MTN MoMo, Orange Money, Visa, Virement)
 *   - 'notchpay' : API NotchPay Cameroun/CEMAC (NOTCHPAY_PUBLIC_KEY + NOTCHPAY_HASH)
 *   - 'cinetpay' : API CinetPay CEMAC/UEMOA (CINETPAY_API_KEY + CINETPAY_SITE_ID)
 * Master Design SARL — Yaoundé, Cameroun
 */
const crypto = require('crypto');

const PROVIDER = (process.env.PAYMENT_PROVIDER || 'sandbox').toLowerCase();
const WEBHOOK_SECRET =
  process.env.PAYMENT_WEBHOOK_SECRET ||
  process.env.NOTCHPAY_HASH ||
  'sidicam-fcfa-webhook-dev-secret-2026';

const CHANNEL_LABELS = {
  mtn_momo: 'MTN Mobile Money (MoMo)',
  orange_money: 'Orange Money',
  card: 'Carte Visa / Mastercard',
  bank: 'Virement bancaire',
};

function getChannelLabel(channel) {
  return CHANNEL_LABELS[channel] || CHANNEL_LABELS.mtn_momo;
}

function signWebhookPayload(rawBody) {
  return crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody))
    .digest('hex');
}

function verifyWebhookSignature(rawBody, signatureHeader) {
  if (!signatureHeader) return false;
  const expected = signWebhookPayload(rawBody);
  const cleanSig = String(signatureHeader).trim().toLowerCase();
  const a = Buffer.from(cleanSig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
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
        currency: 'XAF',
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
      providerRef: data.transaction?.reference || paymentRecord.id,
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
        currency: 'XAF',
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
    if (!res.ok || !data.data?.payment_url) {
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
  signWebhookPayload,
  verifyWebhookSignature,
  initializeGatewayPayment,
};
