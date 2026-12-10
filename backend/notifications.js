/**
 * SIDI-CAM — Service de Notifications Post-Paiement & Livraison (Email + WhatsApp / SMS)
 * Zéro dépendance externe (Node.js fetch natif).
 * Supporte :
 *   - Email : Resend (RESEND_API_KEY), Brevo (BREVO_API_KEY) ou mode journal local ('local-outbox')
 *   - WhatsApp : Meta WhatsApp Business Cloud API (WHATSAPP_CLOUD_TOKEN + WHATSAPP_PHONE_NUMBER_ID)
 *                + génération systématique de lien wa.me pré-rempli 1 clic
 * Charte Master Design SARL : #042e38, #3d879b, #6e695e, #333334, #ffffff (zéro noir, zéro vert)
 */
const pricing = require('../src/config/pricing');
const { formatDualPriceText, MODULE_NAMES } = pricing;

const EMAIL_FROM = process.env.EMAIL_FROM || 'SIDI-CAM Master Design <contact@masterdesign1.com>';
const MASTER_DESIGN_WHATSAPP = String(process.env.MASTER_DESIGN_WHATSAPP || '237699048083').replace(/\D+/g, '');

function normalizeCameroonPhone(phone) {
  const digits = String(phone || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.length === 9 && digits.startsWith('6')) return `237${digits}`;
  return digits;
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildWhatsAppShareUrl(phoneDigits, messageText) {
  const target = normalizeCameroonPhone(phoneDigits) || MASTER_DESIGN_WHATSAPP;
  return `https://wa.me/${encodeURIComponent(target)}?text=${encodeURIComponent(messageText)}`;
}

/**
 * Construit le contenu Email (HTML + texte) et WhatsApp pour un paiement confirmé ou une livraison.
 */
function buildNotificationMessages(context) {
  const {
    type, // 'payment_confirmed' | 'order_delivered'
    paymentId,
    receiptNumber,
    orderId,
    planName,
    customerName,
    customerCity,
    amount,
    channelLabel,
    status,
    baseUrl,
  } = context;

  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const receiptUrl = paymentId ? `${cleanBase}/payment.html?tx=${encodeURIComponent(paymentId)}` : `${cleanBase}/`;
  const verifyUrl = `${cleanBase}/verify.html?order=${encodeURIComponent(orderId)}`;
  const priceLabel = formatDualPriceText(amount || 0);

  const isDelivery = type === 'order_delivered';
  const subject = isDelivery
    ? `[${MODULE_NAMES.platform}] Votre dossier ${planName} (${orderId}) est livré`
    : `[${MODULE_NAMES.platform}] Confirmation de paiement ${receiptNumber || paymentId} · ${orderId}`;

  const whatsappText = isDelivery
    ? [
        `Bonjour ${customerName || 'Client'},`,
        `Votre dossier technique ${MODULE_NAMES.platform} (${planName} · Réf. ${orderId}) est prêt et livré.`,
        `Montant réglé : ${priceLabel}.`,
        `Certificat & QR ${MODULE_NAMES.municipalityVerifier} : ${verifyUrl}`,
        `Suivi & téléchargement : ${cleanBase}/`,
        `— Master Design SARL (Yaoundé) · Design your future`,
      ].join('\n')
    : [
        `Bonjour ${customerName || 'Client'},`,
        `Votre paiement ${MODULE_NAMES.platform} est confirmé !`,
        `• Reçu : ${receiptNumber || paymentId}`,
        `• Commande : ${orderId} (${planName})`,
        `• Montant : ${priceLabel} (${channelLabel || 'FCFA'})`,
        `• Statut : ${status || 'Payé'}`,
        `Reçu & téléchargement sécurisé : ${receiptUrl}`,
        `Certificat & QR ${MODULE_NAMES.municipalityVerifier} : ${verifyUrl}`,
        `— Master Design SARL (Yaoundé) · Design your future`,
      ].join('\n');

  const htmlBody = `
    <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #d7dfe2;border-radius:8px;overflow:hidden;background:#ffffff;color:#333334;">
      <div style="background:#042e38;color:#ffffff;padding:20px 24px;border-bottom:4px solid #3d879b;">
        <div style="font-size:18px;font-weight:700;letter-spacing:0.05em;">${escapeHtml(MODULE_NAMES.platform)} · MASTER DESIGN SARL</div>
        <div style="font-size:12px;opacity:0.85;margin-top:4px;">Yaoundé, Cameroun — Design your future</div>
      </div>
      <div style="padding:22px 24px;">
        <h2 style="margin:0 0 10px;color:#042e38;font-size:18px;">
          ${isDelivery ? 'Votre dossier technique est disponible' : 'Paiement FCFA confirmé avec succès'}
        </h2>
        <p style="margin:0 0 14px;font-size:14px;line-height:1.55;">
          Bonjour <strong>${escapeHtml(customerName || 'Client')}</strong>${customerCity ? ` (${escapeHtml(customerCity)})` : ''},<br/>
          ${
            isDelivery
              ? `Votre commande <strong>${escapeHtml(orderId)}</strong> (${escapeHtml(planName)}) est désormais <strong>Livrée</strong>. Vous pouvez télécharger vos plans et votre certificat municipal.`
              : `Nous confirmons la réception de votre règlement pour le dossier <strong>${escapeHtml(planName)}</strong>.`
          }
        </p>
        <div style="background:#f5f7f8;border:1px solid #d7dfe2;border-left:4px solid #3d879b;border-radius:6px;padding:14px 16px;font-size:13px;line-height:1.7;">
          ${receiptNumber ? `<div><strong>N° Reçu :</strong> ${escapeHtml(receiptNumber)}</div>` : ''}
          <div><strong>Référence commande :</strong> ${escapeHtml(orderId)}</div>
          <div><strong>Montant :</strong> <span style="color:#042e38;font-weight:700;">${escapeHtml(priceLabel)}</span></div>
          ${channelLabel ? `<div><strong>Mode de règlement :</strong> ${escapeHtml(channelLabel)}</div>` : ''}
          <div><strong>Statut :</strong> ${escapeHtml(status || 'Payé')}</div>
        </div>
        <div style="margin-top:18px;">
          ${
            paymentId
              ? `<a href="${escapeHtml(receiptUrl)}" style="display:inline-block;background:#3d879b;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:10px 16px;border-radius:6px;margin-right:8px;margin-bottom:8px;">Télécharger le reçu &amp; les livrables</a>`
              : ''
          }
          <a href="${escapeHtml(verifyUrl)}" style="display:inline-block;background:#042e38;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:10px 16px;border-radius:6px;margin-bottom:8px;">Certificat ${escapeHtml(MODULE_NAMES.municipalityVerifier)} (QR)</a>
        </div>
        <p style="margin:18px 0 0;font-size:12px;color:#6e695e;">
          Visas ${escapeHtml(MODULE_NAMES.onigcValidation)} &amp; ${escapeHtml(MODULE_NAMES.onacValidation)} · Normes CEMAC &amp; Eurocodes · Master Design SARL.
        </p>
      </div>
    </div>
  `.trim();

  return { subject, whatsappText, htmlBody, receiptUrl, verifyUrl };
}

async function sendEmail(toEmail, subject, htmlBody, textBody) {
  const cleanEmail = String(toEmail || '').trim();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { status: 'skipped', provider: 'none', detail: 'Adresse email absente ou invalide.' };
  }

  if (process.env.RESEND_API_KEY) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: EMAIL_FROM,
          to: [cleanEmail],
          subject,
          html: htmlBody,
          text: textBody,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { status: 'failed', provider: 'resend', detail: data.message || `HTTP ${res.status}` };
      }
      return { status: 'sent', provider: 'resend', detail: data.id || 'Envoyé via Resend' };
    } catch (err) {
      return { status: 'failed', provider: 'resend', detail: err.message };
    }
  }

  if (process.env.BREVO_API_KEY) {
    try {
      const senderEmail = (EMAIL_FROM.match(/<([^>]+)>/) || [])[1] || 'contact@masterdesign1.com';
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': process.env.BREVO_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'SIDI-CAM Master Design', email: senderEmail },
          to: [{ email: cleanEmail }],
          subject,
          htmlContent: htmlBody,
          textContent: textBody,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { status: 'failed', provider: 'brevo', detail: data.message || `HTTP ${res.status}` };
      }
      return { status: 'sent', provider: 'brevo', detail: data.messageId || 'Envoyé via Brevo' };
    } catch (err) {
      return { status: 'failed', provider: 'brevo', detail: err.message };
    }
  }

  // Mode journal local (hors-ligne / démo) : trace complète prête pour activation Resend/Brevo
  return {
    status: 'simulated',
    provider: 'local-outbox',
    detail: 'Journalisé localement (configurer RESEND_API_KEY ou BREVO_API_KEY dans .env pour envoi réel).',
  };
}

async function sendWhatsApp(toPhone, textBody) {
  const phoneDigits = normalizeCameroonPhone(toPhone);
  if (!phoneDigits || phoneDigits.length < 9) {
    return { status: 'skipped', provider: 'none', detail: 'Numéro WhatsApp absent ou invalide.', waLink: '' };
  }
  const waLink = buildWhatsAppShareUrl(phoneDigits, textBody);

  if (process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    try {
      const url = `https://graph.facebook.com/v20.0/${encodeURIComponent(
        process.env.WHATSAPP_PHONE_NUMBER_ID
      )}/messages`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_CLOUD_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phoneDigits,
          type: 'text',
          text: { body: textBody, preview_url: true },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          status: 'failed',
          provider: 'whatsapp-cloud',
          detail: (data.error && data.error.message) || `HTTP ${res.status}`,
          waLink,
        };
      }
      const msgId = data.messages && data.messages[0] ? data.messages[0].id : 'Envoyé';
      return { status: 'sent', provider: 'whatsapp-cloud', detail: msgId, waLink };
    } catch (err) {
      return { status: 'failed', provider: 'whatsapp-cloud', detail: err.message, waLink };
    }
  }

  return {
    status: 'simulated',
    provider: 'whatsapp-link',
    detail: 'Lien WhatsApp pré-rempli généré (configurer WHATSAPP_CLOUD_TOKEN pour envoi API automatique).',
    waLink,
  };
}

/**
 * Orchestre l'envoi Email + WhatsApp et retourne les entrées à journaliser dans SQLite.
 */
async function dispatchOrderNotification(context) {
  const built = buildNotificationMessages(context);
  const results = [];

  if (context.customerEmail) {
    const emailRes = await sendEmail(
      context.customerEmail,
      built.subject,
      built.htmlBody,
      built.whatsappText
    );
    results.push({
      channel: 'email',
      recipient: context.customerEmail,
      subject: built.subject,
      preview: built.whatsappText.slice(0, 220),
      status: emailRes.status,
      provider: emailRes.provider,
      detail: emailRes.detail,
      waLink: '',
    });
  }

  if (context.customerPhone) {
    const waRes = await sendWhatsApp(context.customerPhone, built.whatsappText);
    results.push({
      channel: 'whatsapp',
      recipient: context.customerPhone,
      subject: built.subject,
      preview: built.whatsappText.slice(0, 220),
      status: waRes.status,
      provider: waRes.provider,
      detail: waRes.detail,
      waLink: waRes.waLink,
    });
  }

  return {
    messages: built,
    waShareUrl: buildWhatsAppShareUrl(context.customerPhone, built.whatsappText),
    dispatches: results,
  };
}

module.exports = {
  normalizeCameroonPhone,
  buildWhatsAppShareUrl,
  buildNotificationMessages,
  dispatchOrderNotification,
};
