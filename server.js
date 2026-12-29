/**
 * SIDI-CAM — Serveur HTTP + API REST + SQLite + Auth/RBAC + Stockage fichiers locaux
 * Master Design SARL — Yaoundé, Cameroun
 */
const env = require('./backend/env');
env.assertProductionReadiness();

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./backend/db');
const auth = require('./backend/auth');
const payments = require('./backend/payments');
const notifications = require('./backend/notifications');
const aiPrefill = require('./backend/ai-prefill');

const ROOT_DIR = __dirname;
const HOST =
  process.env.HOST ||
  (process.env.RAILWAY_ENVIRONMENT || process.env.RENDER || env.IS_PROD ? '0.0.0.0' : '127.0.0.1');
const PORT = Number(process.env.PORT) || 3000;
const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const SESSION_COOKIE = 'sidicam_session';

/* ==================== LOGIN RATE LIMITER (ANTI BRUTE-FORCE) ==================== */
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;
const loginAttempts = new Map();

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || (req.socket && req.socket.remoteAddress) || 'unknown';
}

function getLoginRateKey(req, email) {
  return `${getClientIp(req)}|${String(email || '').trim().toLowerCase()}`;
}

function checkLoginRateLimit(req, email) {
  const key = getLoginRateKey(req, email);
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return { blocked: false, retryAfterSec: 0 };
  }
  if (entry.count >= LOGIN_MAX_ATTEMPTS) {
    return { blocked: true, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { blocked: false, retryAfterSec: 0 };
}

function recordLoginFailure(req, email) {
  const key = getLoginRateKey(req, email);
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearLoginFailures(req, email) {
  loginAttempts.delete(getLoginRateKey(req, email));
}

function isHttpsRequest(req) {
  if (env.IS_PROD) return true;
  const proto = String((req && req.headers && req.headers['x-forwarded-proto']) || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return proto === 'https' || Boolean(req && req.socket && req.socket.encrypted);
}

function resolveBaseUrl(req) {
  if (env.PUBLIC_BASE_URL) return env.PUBLIC_BASE_URL;
  const proto = isHttpsRequest(req) ? 'https' : 'http';
  return `${proto}://${(req && req.headers && req.headers.host) || 'localhost:' + PORT}`;
}

async function triggerPaymentConfirmedNotifications(payment, req) {
  if (!payment || payment.status !== 'paid') return { logs: [], waShareUrl: '' };
  const existingLogs = store.getNotificationsForPayment(payment.id);
  const baseUrl = resolveBaseUrl(req);
  const primaryOrder = (payment.orders && payment.orders[0]) || {
    id: (payment.orderIds && payment.orderIds[0]) || payment.id,
    planName: 'Dossier SIDI-CAM',
    status: 'Payé',
  };

  if (existingLogs.length > 0) {
    const built = notifications.buildNotificationMessages({
      type: 'payment_confirmed',
      paymentId: payment.id,
      receiptNumber: payment.receiptNumber,
      orderId: primaryOrder.id,
      planName: primaryOrder.planName,
      customerName: payment.customerName,
      customerCity: payment.customerCity,
      amount: payment.amount,
      channelLabel: payments.getChannelLabel(payment.channel),
      status: primaryOrder.status,
      baseUrl,
    });
    return {
      logs: existingLogs,
      waShareUrl: notifications.buildWhatsAppShareUrl(payment.customerPhone, built.whatsappText),
    };
  }

  const dispatched = await notifications.dispatchOrderNotification({
    type: 'payment_confirmed',
    paymentId: payment.id,
    receiptNumber: payment.receiptNumber,
    orderId: primaryOrder.id,
    planName: primaryOrder.planName,
    customerName: payment.customerName,
    customerEmail: payment.customerEmail,
    customerPhone: payment.customerPhone,
    customerCity: payment.customerCity,
    amount: payment.amount,
    channelLabel: payments.getChannelLabel(payment.channel),
    status: primaryOrder.status,
    baseUrl,
  });

  const savedLogs = dispatched.dispatches.map((d) =>
    store.recordNotificationLog({
      eventType: 'payment_confirmed',
      orderId: primaryOrder.id,
      paymentId: payment.id,
      channel: d.channel,
      recipient: d.recipient,
      subject: d.subject,
      status: d.status,
      provider: d.provider,
      detail: d.detail,
      waLink: d.waLink,
    })
  );

  return { logs: savedLogs, waShareUrl: dispatched.waShareUrl };
}

function applySecurityHeaders(req, headers) {
  const out = Object.assign(
    {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    },
    headers || {}
  );
  if (isHttpsRequest(req)) {
    out['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return out;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.dwg': 'application/octet-stream',
  '.zip': 'application/zip',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function sendJson(res, statusCode, data, extraHeaders, req) {
  const payload = JSON.stringify(data);
  const headers = applySecurityHeaders(
    req,
    Object.assign(
      {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
      extraHeaders || {}
    )
  );
  res.writeHead(statusCode, headers);
  res.end(payload);
}

function getAuthenticatedStaff(req) {
  const cookies = auth.parseCookies(req.headers.cookie);
  const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const token = cookies[SESSION_COOKIE] || bearer;
  if (!token) return null;
  const account = store.getSessionAccount(token);
  return account ? { token, account } : null;
}

function requireStaff(req, res, allowedRoles) {
  const session = getAuthenticatedStaff(req);
  if (!session) {
    sendJson(res, 401, { error: 'Authentification requise. Veuillez vous connecter.' });
    return null;
  }
  if (Array.isArray(allowedRoles) && !allowedRoles.includes(session.account.role)) {
    sendJson(res, 403, { error: 'Accès refusé : privilèges insuffisants pour cette action.' });
    return null;
  }
  return session;
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_JSON_BYTES) {
        reject(new Error('Payload trop volumineux'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const raw = await readRawBody(req);
  try {
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    throw new Error('JSON invalide');
  }
}

function readBinaryBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Fichier trop volumineux (max 25 Mo)'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sanitizeFilename(originalName) {
  const base = path.basename(String(originalName || 'fichier.bin'));
  const ext = path.extname(base).toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
  const stem =
    path
      .basename(base, path.extname(base))
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'file';
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${Date.now()}-${suffix}-${stem}${ext}`;
}

function resolveStaticFilePath(pathname) {
  let cleanPath;
  try {
    cleanPath = decodeURIComponent(pathname || '/');
  } catch (_) {
    return null;
  }
  if (cleanPath === '/' || cleanPath === '') {
    cleanPath = '/index.html';
  } else if (cleanPath === '/admin' || cleanPath === '/admin/') {
    cleanPath = '/admin.html';
  } else if (cleanPath === '/payment' || cleanPath === '/payment/') {
    cleanPath = '/payment.html';
  } else if (
    cleanPath === '/verify' ||
    cleanPath === '/verify/' ||
    cleanPath === '/verif' ||
    cleanPath === '/verif/'
  ) {
    cleanPath = '/verify.html';
  }

  const lower = cleanPath.toLowerCase();
  // Bloquer tout fichier caché (.env, .git, .gitignore), sources serveur, DB, backups, scripts, docs internes et livrables privés
  if (
    lower.includes('/.') ||
    lower.startsWith('/data/') ||
    lower.startsWith('/backend/') ||
    lower.startsWith('/scripts/') ||
    lower.startsWith('/deploy/') ||
    lower.startsWith('/backups/') ||
    lower.startsWith('/uploads/deliverables/') ||
    lower.startsWith('/admin/1-') ||
    lower === '/server.js' ||
    lower === '/package.json' ||
    lower === '/package-lock.json' ||
    lower.endsWith('.md') ||
    lower.endsWith('.db') ||
    lower.endsWith('.db-wal') ||
    lower.endsWith('.db-shm') ||
    lower.endsWith('.sqlite') ||
    lower.endsWith('.log')
  ) {
    return null;
  }

  const isPublicUpload = cleanPath.startsWith('/uploads/public/');
  const isPermisUpload = cleanPath.startsWith('/uploads/permis/');
  const resolved = isPublicUpload
    ? path.resolve(store.UPLOADS_PUBLIC_DIR, '.' + cleanPath.slice('/uploads/public'.length))
    : isPermisUpload
      ? path.resolve(store.UPLOADS_PERMIS_DIR, '.' + cleanPath.slice('/uploads/permis'.length))
      : path.resolve(ROOT_DIR, '.' + cleanPath);
  const allowedBase = isPublicUpload
    ? store.UPLOADS_PUBLIC_DIR
    : isPermisUpload
      ? store.UPLOADS_PERMIS_DIR
      : ROOT_DIR;
  if (!resolved.startsWith(allowedBase)) {
    return null;
  }
  return resolved;
}

async function handleApi(req, res, urlObj) {
  const { pathname, searchParams } = urlObj;
  const method = req.method;

  try {
    /* ==================== AUTH ROUTES ==================== */
    if (method === 'GET' && pathname === '/api/auth/me') {
      const session = getAuthenticatedStaff(req);
      if (!session) {
        return sendJson(res, 200, {
          authenticated: false,
          user: null,
          allowDemoLogin: env.ALLOW_DEMO_LOGIN,
        }, null, req);
      }
      return sendJson(res, 200, {
        authenticated: true,
        user: session.account,
        allowDemoLogin: env.ALLOW_DEMO_LOGIN,
      }, null, req);
    }

    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJsonBody(req);
      if (!body.email || !body.password) {
        return sendJson(res, 400, { error: 'Email et mot de passe requis.' }, null, req);
      }
      const limit = checkLoginRateLimit(req, body.email);
      if (limit.blocked) {
        return sendJson(
          res,
          429,
          {
            error: `Trop de tentatives échouées. Réessayez dans ${Math.ceil(limit.retryAfterSec / 60)} minute(s).`,
          },
          { 'Retry-After': String(limit.retryAfterSec) },
          req
        );
      }
      const result = store.authenticateStaff(body.email, body.password);
      if (!result) {
        recordLoginFailure(req, body.email);
        return sendJson(res, 401, { error: 'Identifiants invalides ou compte suspendu.' }, null, req);
      }
      clearLoginFailures(req, body.email);
      const secureFlag = isHttpsRequest(req) ? '; Secure' : '';
      const cookie = `${SESSION_COOKIE}=${encodeURIComponent(result.token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7 * 24 * 3600}${secureFlag}`;
      return sendJson(
        res,
        200,
        { authenticated: true, user: result.account },
        { 'Set-Cookie': cookie },
        req
      );
    }

    if (method === 'POST' && pathname === '/api/auth/logout') {
      const session = getAuthenticatedStaff(req);
      if (session) store.deleteSession(session.token);
      const secureFlag = isHttpsRequest(req) ? '; Secure' : '';
      const clearCookie = `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureFlag}`;
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearCookie }, req);
    }

    /* ==================== PUBLIC ROUTES ==================== */
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        mode: env.NODE_ENV,
        db: 'sqlite',
        auth: 'rbac-sessions',
        paymentProvider: payments.PROVIDER,
        counts: {
          projects: store.getAllProjects().length,
          publishedProjects: store.getPublishedFrontProjects().length,
          orders: store.getAllOrders().length,
          payments: store.getAllPayments().length,
          leads: store.getAllLeads().length,
          municipalityChecks: store.getAllMunicipalityChecks().length,
        },
      }, null, req);
    }

    if (method === 'GET' && pathname === '/api/public/bootstrap') {
      const pricing = store.getPricing();
      const plans = store.getPublishedFrontProjects();
      return sendJson(res, 200, {
        plans,
        pricing,
        activePromotions: store.getActivePromotions(),
        simulatorConfig: store.computeSimulatorConfig(pricing),
      });
    }

    if (method === 'GET' && pathname.startsWith('/api/public/projects/')) {
      const id = decodeURIComponent(pathname.slice('/api/public/projects/'.length));
      const detail = store.getPublicProjectDetail(id);
      if (!detail) {
        return sendJson(res, 404, { error: 'Modèle introuvable.' });
      }
      const pricing = store.getPricing();
      return sendJson(res, 200, {
        project: detail.project,
        front: detail.front,
        engineer: detail.engineer,
        similar: detail.similar,
        pricing,
        activePromotions: store.getActivePromotions(),
        simulatorConfig: store.computeSimulatorConfig(pricing),
      });
    }

    if (method === 'GET' && pathname.startsWith('/api/public/verify/')) {
      const code = decodeURIComponent(pathname.slice('/api/public/verify/'.length));
      const orderRef = urlObj.searchParams.get('order') || '';
      const recRef = urlObj.searchParams.get('rec') || '';
      const result = store.verifyCertificateByCode(code, orderRef, recRef);
      if (!result) {
        return sendJson(res, 404, {
          verified: false,
          error: 'Aucun certificat officiel SIDI-CAM ne correspond à cette référence.',
        });
      }
      return sendJson(res, 200, result);
    }

    if (method === 'GET' && pathname === '/api/public/verify') {
      const code = urlObj.searchParams.get('qr') || urlObj.searchParams.get('code') || '';
      const orderRef = urlObj.searchParams.get('order') || '';
      const recRef = urlObj.searchParams.get('rec') || '';
      if (!code && !orderRef && !recRef) {
        return sendJson(res, 400, {
          verified: false,
          error: 'Veuillez saisir un Code QR (SIDI-QR-...), un N° de reçu (REC-...), une référence plan (MD-...) ou une référence commande (CMD-...).',
        });
      }
      const result = store.verifyCertificateByCode(code, orderRef, recRef);
      if (!result) {
        return sendJson(res, 404, {
          verified: false,
          error: 'Aucun certificat officiel ou reçu SIDI-CAM ne correspond à cette référence.',
        });
      }
      return sendJson(res, 200, result);
    }

    if (method === 'POST' && pathname === '/api/public/track-order') {
      const body = await readJsonBody(req);
      if (!body.orderId || !body.contact) {
        return sendJson(res, 400, {
          error: 'Veuillez saisir la référence de commande et votre téléphone ou email.',
        });
      }
      const tracked = store.trackClientOrder(body.orderId, body.contact);
      if (!tracked) {
        return sendJson(res, 404, {
          error: 'Aucune commande ne correspond à cette référence et ce contact.',
        });
      }
      return sendJson(res, 200, { order: tracked });
    }

    /* ==================== FCFA PAYMENTS & SIGNED WEBHOOKS ==================== */
    if (method === 'POST' && pathname === '/api/payments/initiate') {
      const body = await readJsonBody(req);
      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        return sendJson(res, 400, { error: 'Le panier est vide.' });
      }
      const customerName = String(body.customer?.name || '').trim();
      const customerPhone = String(body.customer?.phone || '').trim();
      const customerEmail = String(body.customer?.email || '').trim();
      const customerCity = String(body.customer?.city || 'Yaoundé').trim();
      if (!customerName || !customerPhone) {
        return sendJson(res, 400, { error: 'Nom complet et numéro de téléphone requis.' });
      }

      const channelCode = payments.CHANNEL_LABELS[body.channel] ? body.channel : 'mtn_momo';
      const channelLabel = payments.getChannelLabel(channelCode);

      // 1. Create orders strictly in 'En attente de paiement' until webhook confirmation
      const createdOrders = items.map((item) =>
        store.createOrder({
          client: customerName,
          email: customerEmail,
          phone: customerPhone,
          city: customerCity,
          planId: item.planId,
          planName: item.planName,
          flexOptions: item.flexOptions || [],
          note: item.notes || '',
          amount: Number(item.totalPrice) || 0,
          payment: channelLabel,
          status: 'En attente de paiement',
        })
      );

      const totalAmount = createdOrders.reduce((acc, o) => acc + (Number(o.amount) || 0), 0);
      const paymentRec = store.createPaymentRecord({
        orderIds: createdOrders.map((o) => o.id),
        provider: payments.PROVIDER,
        channel: channelCode,
        amount: totalAmount,
        customerName,
        customerPhone,
        customerEmail,
        customerCity,
      });

      const baseUrl = resolveBaseUrl(req);
      const gw = await payments.initializeGatewayPayment(paymentRec, baseUrl);
      const savedPayment = store.updatePaymentProviderRef(paymentRec.id, gw.provider, gw.providerRef);

      return sendJson(res, 201, {
        paymentId: savedPayment.id,
        orderRefs: savedPayment.orderIds,
        ref: savedPayment.orderIds[0],
        amount: savedPayment.amount,
        currency: 'XAF',
        channel: channelCode,
        channelLabel,
        provider: gw.provider,
        checkoutUrl: gw.checkoutUrl,
      }, null, req);
    }

    if (method === 'POST' && pathname === '/api/payments/webhook') {
      const rawBody = await readRawBody(req);
      let parsed;
      try {
        parsed = await payments.parseAndVerifyIncomingWebhook(req, rawBody);
      } catch (_) {
        return sendJson(res, 400, { error: 'Payload webhook invalide.' }, null, req);
      }
      if (!parsed.ok) {
        return sendJson(res, parsed.status || 401, { error: parsed.error }, null, req);
      }
      const updated = store.applyPaymentWebhook(parsed.paymentId, parsed.outcome, {
        channel: parsed.channel,
        channelLabel: parsed.channel ? payments.getChannelLabel(parsed.channel) : null,
        providerRef: parsed.providerRef || '',
      });
      if (!updated) {
        return sendJson(res, 404, { error: 'Transaction introuvable.' }, null, req);
      }
      const notifRes =
        updated.status === 'paid'
          ? await triggerPaymentConfirmedNotifications(updated, req)
          : { logs: [], waShareUrl: '' };
      return sendJson(res, 200, {
        ok: true,
        provider: parsed.provider,
        payment: updated,
        notifications: notifRes.logs,
      }, null, req);
    }

    if (method === 'GET' && pathname.startsWith('/api/payments/') && !pathname.endsWith('/sandbox-complete')) {
      const id = decodeURIComponent(pathname.slice('/api/payments/'.length));
      let payment = store.getPaymentById(id);
      if (!payment) {
        return sendJson(res, 404, { error: 'Transaction de paiement introuvable.' }, null, req);
      }
      // Réconciliation serveur-à-serveur automatique au retour NotchPay / CinetPay si encore pending
      if (payment.status === 'pending' && payment.provider !== 'sandbox') {
        try {
          const check = await payments.verifyGatewayTransaction(payment.id, payment.provider);
          if (check.verified && check.outcome !== 'pending') {
            payment =
              store.applyPaymentWebhook(payment.id, check.outcome, {
                channel: check.channel,
                channelLabel: check.channel ? payments.getChannelLabel(check.channel) : null,
                providerRef: check.providerRef,
              }) || payment;
          }
        } catch (_) {}
      }
      const notifInfo =
        payment.status === 'paid'
          ? await triggerPaymentConfirmedNotifications(payment, req)
          : { logs: store.getNotificationsForPayment(payment.id), waShareUrl: '' };

      return sendJson(res, 200, {
        payment: Object.assign({}, payment, {
          channelLabel: payments.getChannelLabel(payment.channel),
          isSandbox: payment.provider === 'sandbox',
          notifications: notifInfo.logs,
          whatsappShareUrl: notifInfo.waShareUrl,
        }),
      }, null, req);
    }

    if (method === 'POST' && pathname.startsWith('/api/payments/') && pathname.endsWith('/sandbox-complete')) {
      const id = decodeURIComponent(
        pathname.slice('/api/payments/'.length, pathname.length - '/sandbox-complete'.length)
      );
      const existing = store.getPaymentById(id);
      if (!existing) {
        return sendJson(res, 404, { error: 'Transaction introuvable.' }, null, req);
      }
      if (existing.provider !== 'sandbox') {
        return sendJson(res, 403, { error: 'Simulation désactivée en mode production.' }, null, req);
      }
      const body = await readJsonBody(req);
      const outcome = body.outcome || 'paid';
      const channel = payments.CHANNEL_LABELS[body.channel] ? body.channel : existing.channel;

      // Exercise the exact same HMAC-SHA256 webhook signing & verification pipeline
      const webhookPayload = JSON.stringify({
        paymentId: existing.id,
        status: outcome,
        channel,
        providerRef: `SBX-CONF-${Date.now().toString().slice(-6)}`,
      });
      const signature = payments.signWebhookPayload(webhookPayload);
      if (!payments.verifyWebhookSignature(webhookPayload, signature)) {
        return sendJson(res, 500, { error: 'Échec vérification signature interne.' }, null, req);
      }

      const updated = store.applyPaymentWebhook(existing.id, outcome, {
        channel,
        channelLabel: payments.getChannelLabel(channel),
        providerRef: JSON.parse(webhookPayload).providerRef,
      });
      const notifInfo =
        updated && updated.status === 'paid'
          ? await triggerPaymentConfirmedNotifications(updated, req)
          : { logs: [], waShareUrl: '' };

      return sendJson(res, 200, {
        ok: true,
        webhookVerified: true,
        payment: Object.assign({}, updated, {
          channelLabel: payments.getChannelLabel(updated.channel),
          isSandbox: true,
          notifications: notifInfo.logs,
          whatsappShareUrl: notifInfo.waShareUrl,
        }),
      }, null, req);
    }

    /* ==================== PROTECTED ADMIN & MAIRIE BOOTSTRAP ==================== */
    if (method === 'GET' && pathname === '/api/admin/bootstrap') {
      const session = requireStaff(req, res, ['admin', 'engineer', 'onac', 'mairie']);
      if (!session) return;
      const role = session.account.role;
      const isAdmin = role === 'admin';
      const isMairie = role === 'mairie';
      const allProjects = store.getAllProjects();
      const allOrders = store.getAllOrders();

      return sendJson(res, 200, {
        user: session.account,
        projects: isMairie
          ? allProjects.filter((p) => p.status === 'publie' || p.onigcValidated || p.onacValidated)
          : allProjects,
        orders: isMairie
          ? allOrders.map((o) => ({
              id: o.id,
              date: o.date,
              client: o.client,
              city: o.city,
              planId: o.planId,
              planName: o.planName,
              flexOptions: o.flexOptions,
              status: o.status,
              engineer: o.engineer,
            }))
          : allOrders,
        payments: isMairie ? [] : store.getAllPayments(),
        pricing: isMairie ? null : store.getPricing(),
        pricingMatrix: isMairie ? null : store.getPricingMatrix(),
        materialsRatios: isMairie ? null : store.getMaterialsRatios(),
        activePromotions: store.getActivePromotions(),
        promotions: isAdmin ? store.getAllPromotions() : [],
        promoCalendar: isAdmin ? store.getPromoCalendar() : [],
        users: isAdmin ? store.getAllUsers() : [],
        leads: isAdmin ? store.getAllLeads() : [],
        staffAccounts: isAdmin ? store.listStaffAccounts() : [],
        municipalityChecks: store.getAllMunicipalityChecks(),
        notificationLogs: isMairie ? [] : store.getAllNotificationLogs(),
        engineers: store.getAllValidators(),
      });
    }

    /* ==================== JOURNAL D'AUDIT CONTRÔLES MAIRIE ==================== */
    if (method === 'GET' && pathname === '/api/municipality/checks') {
      if (!requireStaff(req, res, ['admin', 'engineer', 'onac', 'mairie'])) return;
      return sendJson(res, 200, { checks: store.getAllMunicipalityChecks() });
    }

    if (method === 'POST' && pathname === '/api/municipality/checks') {
      const session = requireStaff(req, res, ['admin', 'engineer', 'onac', 'mairie']);
      if (!session) return;
      const body = await readJsonBody(req);
      if (!body.qrCodeId && !body.code && !body.projectId && !body.orderId) {
        return sendJson(res, 400, {
          error: 'Code QR, référence modèle ou référence commande requis pour enregistrer le contrôle.',
        });
      }
      const created = store.createMunicipalityCheck(body, session.account);
      if (!created) {
        return sendJson(res, 404, {
          error: 'Dossier introuvable dans le registre officiel SIDI-CAM.',
        });
      }
      return sendJson(res, 201, {
        check: created.check,
        auditSummary: created.auditSummary,
      });
    }

    if (method === 'GET' && pathname === '/api/municipality/checks/export.csv') {
      if (!requireStaff(req, res, ['admin', 'engineer', 'onac', 'mairie'])) return;
      const csv = store.exportMunicipalityChecksCsv();
      res.writeHead(
        200,
        applySecurityHeaders(req, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="sidicam-journal-controles-mairie.csv"',
          'Cache-Control': 'no-store',
        })
      );
      res.end(csv);
      return;
    }

    /* ==================== AI PREFILL ASSISTANT & PROMOTIONS ==================== */
    if (method === 'POST' && pathname === '/api/ai/prefill-project') {
      if (!requireStaff(req, res, ['admin', 'engineer', 'onac'])) return;
      const body = await readJsonBody(req);
      const suggestion = await aiPrefill.generateProjectPrefill(body, store.getPricingMatrix());
      return sendJson(res, 200, suggestion, null, req);
    }

    if (method === 'POST' && pathname === '/api/ai/promo-command') {
      if (!requireStaff(req, res, ['admin'])) return;
      const body = await readJsonBody(req);
      if (!body.command || !String(body.command).trim()) {
        return sendJson(res, 400, { error: 'Veuillez saisir une instruction promotionnelle.' }, null, req);
      }
      const parsed = aiPrefill.parsePromotionCommand(body.command, store.getAllProjects());
      return sendJson(res, 200, { preview: parsed }, null, req);
    }

    if (method === 'GET' && pathname === '/api/pricing-matrix') {
      if (!requireStaff(req, res, ['admin', 'engineer', 'onac'])) return;
      return sendJson(res, 200, { pricingMatrix: store.getPricingMatrix() }, null, req);
    }

    if (method === 'PUT' && pathname === '/api/pricing-matrix') {
      if (!requireStaff(req, res, ['admin'])) return;
      const body = await readJsonBody(req);
      const matrix = store.savePricingMatrix(body);
      return sendJson(res, 200, { pricingMatrix: matrix }, null, req);
    }

    if (method === 'GET' && pathname === '/api/materials-ratios') {
      if (!requireStaff(req, res, ['admin', 'engineer', 'onac'])) return;
      return sendJson(res, 200, { materialsRatios: store.getMaterialsRatios() }, null, req);
    }

    if (method === 'PUT' && pathname === '/api/materials-ratios') {
      if (!requireStaff(req, res, ['admin'])) return;
      const body = await readJsonBody(req);
      const materialsRatios = store.saveMaterialsRatios(body);
      return sendJson(res, 200, { materialsRatios }, null, req);
    }

    if (method === 'GET' && pathname === '/api/promo-calendar') {
      if (!requireStaff(req, res, ['admin'])) return;
      return sendJson(res, 200, { promoCalendar: store.getPromoCalendar() }, null, req);
    }

    if (method === 'POST' && pathname === '/api/promo-calendar') {
      if (!requireStaff(req, res, ['admin'])) return;
      const body = await readJsonBody(req);
      const promoCalendar = store.upsertPromoEvent(body);
      return sendJson(res, 200, { promoCalendar }, null, req);
    }

    if (method === 'DELETE' && pathname.startsWith('/api/promo-calendar/')) {
      if (!requireStaff(req, res, ['admin'])) return;
      const id = decodeURIComponent(pathname.slice('/api/promo-calendar/'.length));
      const deleted = store.deletePromoEvent(id);
      return deleted
        ? sendJson(res, 200, { deleted: true, promoCalendar: store.getPromoCalendar() }, null, req)
        : sendJson(res, 404, { error: 'Événement introuvable.' }, null, req);
    }

    if (method === 'GET' && pathname === '/api/promotions') {
      const scope = searchParams.get('scope');
      if (scope === 'all') {
        if (!requireStaff(req, res, ['admin'])) return;
        return sendJson(res, 200, {
          promotions: store.getAllPromotions(),
          activePromotions: store.getActivePromotions(),
        }, null, req);
      }
      return sendJson(res, 200, { activePromotions: store.getActivePromotions() }, null, req);
    }

    if (method === 'POST' && pathname === '/api/promotions') {
      const session = requireStaff(req, res, ['admin']);
      if (!session) return;
      const body = await readJsonBody(req);
      const promotion = store.createPromotion(body, session.account);
      return sendJson(res, 201, {
        promotion,
        promotions: store.getAllPromotions(),
        activePromotions: store.getActivePromotions(),
      }, null, req);
    }

    if (method === 'POST' && pathname === '/api/promotions/deactivate-all') {
      if (!requireStaff(req, res, ['admin'])) return;
      const count = store.deactivateAllPromotions();
      return sendJson(res, 200, {
        deactivatedCount: count,
        promotions: store.getAllPromotions(),
        activePromotions: store.getActivePromotions(),
      }, null, req);
    }

    if (method === 'POST' && pathname.startsWith('/api/promotions/') && pathname.endsWith('/deactivate')) {
      if (!requireStaff(req, res, ['admin'])) return;
      const id = decodeURIComponent(
        pathname.slice('/api/promotions/'.length, pathname.length - '/deactivate'.length)
      );
      const ok = store.deactivatePromotion(id);
      return ok
        ? sendJson(res, 200, {
            ok: true,
            promotions: store.getAllPromotions(),
            activePromotions: store.getActivePromotions(),
          }, null, req)
        : sendJson(res, 404, { error: 'Promotion introuvable.' }, null, req);
    }

    /* ==================== PROJECTS CRUD ==================== */
    if (method === 'GET' && pathname === '/api/projects') {
      const scope = searchParams.get('scope');
      if (scope === 'public') {
        return sendJson(res, 200, { projects: store.getPublishedFrontProjects() });
      }
      if (!requireStaff(req, res, ['admin', 'engineer', 'onac'])) return;
      return sendJson(res, 200, { projects: store.getAllProjects() });
    }

    if (method === 'POST' && pathname === '/api/projects') {
      const session = requireStaff(req, res, ['admin', 'engineer', 'onac']);
      if (!session) return;
      const body = await readJsonBody(req);
      if (!body.id || !body.name) {
        return sendJson(res, 400, { error: 'Référence (id) et nom du projet requis.' });
      }
      const existing = store.getProjectById(body.id);
      const nextPayload = Object.assign({}, body);
      if (session.account.role === 'engineer') {
        nextPayload.onacValidated = existing ? Boolean(existing.onacValidated) : false;
      } else if (session.account.role === 'onac') {
        nextPayload.onigcValidated = existing ? Boolean(existing.onigcValidated) : false;
      }
      const saved = store.upsertProject(nextPayload);
      return sendJson(res, 201, { project: saved });
    }

    if (pathname.startsWith('/api/projects/')) {
      const id = decodeURIComponent(pathname.slice('/api/projects/'.length));
      if (method === 'GET') {
        if (!requireStaff(req, res, ['admin', 'engineer', 'onac'])) return;
        const proj = store.getProjectById(id);
        return proj
          ? sendJson(res, 200, { project: proj })
          : sendJson(res, 404, { error: 'Projet introuvable.' });
      }
      if (method === 'PUT') {
        const session = requireStaff(req, res, ['admin', 'engineer', 'onac']);
        if (!session) return;
        const body = await readJsonBody(req);
        const existing = store.getProjectById(id);
        const nextPayload = Object.assign({}, body, { id });
        if (session.account.role === 'engineer') {
          nextPayload.onacValidated = existing ? Boolean(existing.onacValidated) : false;
        } else if (session.account.role === 'onac') {
          nextPayload.onigcValidated = existing ? Boolean(existing.onigcValidated) : false;
        }
        const saved = store.upsertProject(nextPayload);
        return sendJson(res, 200, { project: saved });
      }
      if (method === 'DELETE') {
        if (!requireStaff(req, res, ['admin'])) return;
        const deleted = store.deleteProject(id);
        return deleted
          ? sendJson(res, 200, { deleted: true, id })
          : sendJson(res, 404, { error: 'Projet introuvable.' });
      }
    }

    /* ==================== ORDERS ==================== */
    if (method === 'GET' && pathname === '/api/orders') {
      if (!requireStaff(req, res, ['admin', 'engineer', 'onac'])) return;
      return sendJson(res, 200, { orders: store.getAllOrders() });
    }

    // Public checkout endpoint (Front-Office cart)
    if (method === 'POST' && pathname === '/api/orders') {
      const body = await readJsonBody(req);
      if (Array.isArray(body.items) && body.items.length > 0) {
        const createdOrders = body.items.map((item) =>
          store.createOrder({
            client: body.customer?.name || 'Client SIDI-CAM',
            email: body.customer?.email || '',
            phone: body.customer?.phone || '',
            city: body.customer?.city || 'Yaoundé',
            planId: item.planId,
            planName: item.planName,
            flexOptions: item.flexOptions || [],
            note: item.notes || '',
            amount: item.totalPrice,
            payment: body.payment || 'MTN MoMo',
          })
        );
        return sendJson(res, 201, { orders: createdOrders, ref: createdOrders[0].id });
      }
      const created = store.createOrder(body);
      return sendJson(res, 201, { order: created, ref: created.id });
    }

    if (method === 'POST' && pathname.startsWith('/api/orders/') && pathname.endsWith('/notify')) {
      if (!requireStaff(req, res, ['admin', 'engineer', 'onac'])) return;
      const id = decodeURIComponent(
        pathname.slice('/api/orders/'.length, pathname.length - '/notify'.length)
      );
      const order = store.getOrderById(id);
      if (!order) {
        return sendJson(res, 404, { error: 'Commande introuvable.' }, null, req);
      }
      const eventType = order.status === 'Livré' ? 'order_delivered' : 'payment_confirmed';
      const dispatched = await notifications.dispatchOrderNotification({
        type: eventType,
        paymentId: '',
        receiptNumber: '',
        orderId: order.id,
        planName: order.planName,
        customerName: order.client,
        customerEmail: order.email,
        customerPhone: order.phone,
        customerCity: order.city,
        amount: order.amount,
        channelLabel: order.payment,
        status: order.status,
        baseUrl: resolveBaseUrl(req),
      });
      const savedLogs = dispatched.dispatches.map((d) =>
        store.recordNotificationLog({
          eventType,
          orderId: order.id,
          paymentId: '',
          channel: d.channel,
          recipient: d.recipient,
          subject: d.subject,
          status: d.status,
          provider: d.provider,
          detail: d.detail,
          waLink: d.waLink,
        })
      );
      return sendJson(res, 200, {
        ok: true,
        logs: savedLogs,
        whatsappShareUrl: dispatched.waShareUrl,
      }, null, req);
    }

    if (method === 'PATCH' && pathname.startsWith('/api/orders/')) {
      if (!requireStaff(req, res, ['admin', 'engineer', 'onac'])) return;
      const id = decodeURIComponent(pathname.slice('/api/orders/'.length));
      const body = await readJsonBody(req);
      const updated = store.updateOrderStatus(id, body.status);
      return updated
        ? sendJson(res, 200, { order: updated })
        : sendJson(res, 400, { error: 'Commande introuvable ou statut invalide.' });
    }

    /* ==================== PRICING (ADMIN ONLY FOR MUTATIONS) ==================== */
    if (method === 'GET' && pathname === '/api/pricing') {
      const pricing = store.getPricing();
      return sendJson(res, 200, { pricing, simulatorConfig: store.computeSimulatorConfig(pricing) });
    }

    if (method === 'PUT' && pathname === '/api/pricing') {
      if (!requireStaff(req, res, ['admin'])) return;
      const body = await readJsonBody(req);
      const pricing = store.savePricing(body);
      return sendJson(res, 200, { pricing, simulatorConfig: store.computeSimulatorConfig(pricing) });
    }

    if (method === 'POST' && pathname === '/api/pricing/reset') {
      if (!requireStaff(req, res, ['admin'])) return;
      const pricing = store.resetPricing();
      return sendJson(res, 200, { pricing, simulatorConfig: store.computeSimulatorConfig(pricing) });
    }

    /* ==================== USERS & B2B LEADS (ADMIN ONLY FOR READ/MUTATION) ==================== */
    if (method === 'GET' && pathname === '/api/users') {
      if (!requireStaff(req, res, ['admin'])) return;
      return sendJson(res, 200, { users: store.getAllUsers() });
    }

    if (method === 'PATCH' && pathname.startsWith('/api/users/')) {
      if (!requireStaff(req, res, ['admin'])) return;
      const id = decodeURIComponent(pathname.slice('/api/users/'.length));
      const updated = store.toggleUserStatus(id);
      return updated
        ? sendJson(res, 200, { user: updated })
        : sendJson(res, 404, { error: 'Utilisateur introuvable.' });
    }

    if (method === 'GET' && pathname === '/api/leads') {
      if (!requireStaff(req, res, ['admin'])) return;
      return sendJson(res, 200, { leads: store.getAllLeads() });
    }

    // Public B2B demo form submission
    if (method === 'POST' && pathname === '/api/leads') {
      const body = await readJsonBody(req);
      if (!body.name || (!body.phone && !body.email)) {
        return sendJson(res, 400, { error: 'Nom et contact (téléphone ou email) requis.' });
      }
      const lead = store.createLead(body);
      return sendJson(res, 201, { lead });
    }

    if (method === 'PATCH' && pathname.startsWith('/api/leads/')) {
      if (!requireStaff(req, res, ['admin'])) return;
      const id = decodeURIComponent(pathname.slice('/api/leads/'.length));
      const body = await readJsonBody(req);
      const updated = store.updateLeadStatus(id, body.status);
      return updated
        ? sendJson(res, 200, { lead: updated })
        : sendJson(res, 400, { error: 'Demande B2B introuvable ou statut invalide.' });
    }

    /* ==================== STAFF & VALIDATOR ACCOUNTS (ONIGC / ONAC / MAIRIE / ADMIN) ==================== */
    if (method === 'GET' && pathname === '/api/staff-accounts') {
      if (!requireStaff(req, res, ['admin'])) return;
      return sendJson(res, 200, {
        staffAccounts: store.listStaffAccounts(),
        engineers: store.getAllValidators(),
      }, null, req);
    }

    if (method === 'POST' && pathname === '/api/staff-accounts') {
      if (!requireStaff(req, res, ['admin'])) return;
      const body = await readJsonBody(req);
      const account = store.createStaffAccount(body);
      return sendJson(res, 201, {
        account,
        engineers: store.getAllValidators(),
      }, null, req);
    }

    if (method === 'GET' && pathname.startsWith('/api/staff-accounts/') && pathname.endsWith('/password')) {
      if (!requireStaff(req, res, ['admin'])) return;
      const id = decodeURIComponent(
        pathname.slice('/api/staff-accounts/'.length, pathname.length - '/password'.length)
      );
      const info = store.getStaffAccountPassword(id);
      if (!info) {
        return sendJson(res, 404, { error: 'Compte utilisateur introuvable.' }, null, req);
      }
      return sendJson(res, 200, info, null, req);
    }

    if (pathname.startsWith('/api/staff-accounts/')) {
      const id = decodeURIComponent(pathname.slice('/api/staff-accounts/'.length));
      if (method === 'PUT' || method === 'PATCH') {
        const session = requireStaff(req, res, ['admin']);
        if (!session) return;
        const body = await readJsonBody(req);
        const updated = store.updateStaffAccount(id, body, session.account);
        if (!updated) {
          return sendJson(res, 404, { error: 'Compte utilisateur introuvable.' }, null, req);
        }
        return sendJson(res, 200, {
          account: updated,
          engineers: store.getAllValidators(),
        }, null, req);
      }
      if (method === 'DELETE') {
        const session = requireStaff(req, res, ['admin']);
        if (!session) return;
        const deleted = store.deleteStaffAccount(id, session.account);
        if (!deleted) {
          return sendJson(res, 404, { error: 'Compte utilisateur introuvable.' }, null, req);
        }
        return sendJson(res, 200, {
          deleted: true,
          id,
          engineers: store.getAllValidators(),
        }, null, req);
      }
    }

    /* ==================== DOSSIERS PERMIS (IMPLANTER / BATIR) ==================== */
    if (method === 'GET' && pathname === '/api/public/permis/verify') {
      const token = searchParams.get('token') || searchParams.get('dossier') || '';
      const dossier = store.getPermisDossierByToken(token);
      if (!dossier) {
        return sendJson(res, 404, { valid: false, error: 'Dossier permis introuvable.' }, null, req);
      }
      return sendJson(
        res,
        200,
        {
          valid: dossier.statut === 'valide',
          dossier: {
            numeroDossier: dossier.numeroDossier,
            projetId: dossier.projetId,
            orderId: dossier.orderId,
            typePermis: dossier.typePermis,
            mairieCible: dossier.mairieCible,
            statut: dossier.statut,
            dateDepot: dossier.dateDepot,
            dateEcheanceInstruction: dossier.dateEcheanceInstruction,
            dateLimiteCompletude: dossier.dateLimiteCompletude,
            delaiCompletudeJours: dossier.delaiCompletudeJours,
            daysRemaining: dossier.daysRemaining,
            isOverdue: dossier.isOverdue,
            isComplete: dossier.isComplete,
            qrCodeToken: dossier.qrCodeToken,
            piecesProgress: dossier.piecesProgress,
            pieces: (dossier.pieces || []).map((p) => ({
              key: p.key,
              label: p.label,
              copies: p.copies || '',
              status: p.status,
              fileName: p.fileName || '',
              optional: Boolean(p.optional),
            })),
            acquiredPieces: (dossier.acquiredPieces || []).map((p) => ({
              key: p.key,
              label: p.label,
              status: p.status,
              fileName: p.fileName || '',
            })),
            missingPieces: (dossier.missingPieces || []).map((p) => ({
              key: p.key,
              label: p.label,
              copies: p.copies || '',
              status: p.status,
            })),
            devisUploaded: Boolean(dossier.devisUploaded),
            montantEstimeTravaux: Number(dossier.montantEstimeTravaux || 0),
            mairieFeeBreakdown: dossier.mairieFeeBreakdown,
            totalAPayerMairie: Number(dossier.totalAPayerMairie || 0),
            paiementMairieStatut: dossier.paiementMairieStatut || 'non_paye',
            mairieBankAccount: dossier.mairieBankAccount,
            latestMairiePayment: dossier.latestMairiePayment,
            updatedAt: dossier.updatedAt,
          },
        },
        null,
        req
      );
    }

    if (method === 'GET' && pathname === '/api/public/permis/mairies') {
      const mairies = store.listMairieAccounts().map((m) => m.mairieNom);
      return sendJson(res, 200, { mairies }, null, req);
    }

    if (method === 'POST' && pathname === '/api/public/permis/update-meta') {
      const body = await readJsonBody(req);
      const token = String(body.token || '').trim();
      const existing = store.getPermisDossierByToken(token);
      if (!existing) return sendJson(res, 404, { error: 'Dossier permis introuvable.' }, null, req);
      if (existing.paiementMairieStatut === 'paye') {
        return sendJson(res, 400, { error: 'Dossier déjà réglé à la Mairie.' }, null, req);
      }
      const patch = {};
      if (body.mairieCible && String(body.mairieCible).trim()) {
        patch.mairieCible = String(body.mairieCible).trim();
      }
      if (body.typePermis === 'implanter' || body.typePermis === 'batir') {
        patch.typePermis = body.typePermis;
      }
      const updated = store.updatePermisDossier(existing.id, patch);
      return sendJson(res, 200, { dossier: updated }, null, req);
    }

    if (method === 'POST' && pathname === '/api/public/permis/update-devis-amount') {
      const body = await readJsonBody(req);
      const existing = store.getPermisDossierByToken(body.token || '');
      if (!existing) return sendJson(res, 404, { error: 'Dossier permis introuvable.' }, null, req);
      const montant = Math.max(0, Math.round(Number(body.montantEstimeTravaux || 0)));
      const updated = store.updatePermisDossier(existing.id, { montantEstimeTravaux: montant });
      return sendJson(res, 200, { dossier: updated }, null, req);
    }

    if (method === 'POST' && pathname === '/api/public/permis/pay-mairie') {
      const body = await readJsonBody(req);
      const token = String(body.token || '').trim();
      const existing = store.getPermisDossierByToken(token);
      if (!existing) return sendJson(res, 404, { error: 'Dossier permis introuvable.' }, null, req);
      if (!existing.devisUploaded && Number(existing.montantEstimeTravaux || 0) <= 0) {
        return sendJson(res, 400, { error: 'Veuillez d’abord téléverser le devis sommaire pour évaluer les frais Mairie.' }, null, req);
      }
      const canal = String(body.canal || 'bank').trim();
      const autoConfirm = payments.PROVIDER === 'sandbox' && Boolean(body.confirmImmediate);
      const result = store.initiateMairiePayment(token, {
        canal,
        referenceBancaire: body.referenceBancaire || '',
        autoConfirm,
      });
      return sendJson(
        res,
        201,
        {
          payment: result.payment,
          dossier: result.dossier,
          provider: payments.PROVIDER,
        },
        null,
        req
      );
    }

    if (method === 'GET' && pathname === '/api/mairie/accounts') {
      if (!requireStaff(req, res, ['admin', 'mairie', 'engineer', 'onac'])) return;
      return sendJson(res, 200, { accounts: store.listMairieAccounts() });
    }

    if (method === 'POST' && pathname === '/api/mairie/accounts') {
      if (!requireStaff(req, res, ['admin', 'mairie'])) return;
      const body = await readJsonBody(req);
      const account = store.upsertMairieAccount(body);
      return sendJson(res, 200, { account });
    }

    if (method === 'POST' && pathname === '/api/mairie/payments/confirm') {
      if (!requireStaff(req, res, ['admin', 'mairie'])) return;
      const body = await readJsonBody(req);
      const result = store.confirmMairiePayment(body.paymentId, body.referenceBancaire);
      if (!result) return sendJson(res, 404, { error: 'Paiement Mairie introuvable.' });
      return sendJson(res, 200, result);
    }

    if (method === 'POST' && pathname === '/api/public/permis/client-dossier') {
      const body = await readJsonBody(req);
      const dossier = store.getOrCreateClientPermisDossier(
        body.orderId,
        body.contact,
        body.typePermis || 'implanter'
      );
      if (!dossier) {
        return sendJson(res, 404, { error: 'Commande ou contact non reconnu.' }, null, req);
      }
      return sendJson(res, 200, { dossier }, null, req);
    }

    if (method === 'POST' && pathname === '/api/public/permis/upload-piece') {
      const token = searchParams.get('token') || '';
      const pieceKey = searchParams.get('pieceKey') || '';
      const rawName = decodeURIComponent(req.headers['x-filename'] || searchParams.get('filename') || 'piece.pdf');
      const existing = store.getPermisDossierByToken(token);
      if (!existing) {
        return sendJson(res, 404, { error: 'Dossier permis introuvable.' }, null, req);
      }
      if (!pieceKey || !existing.pieces.some((p) => p.key === pieceKey)) {
        return sendJson(res, 400, { error: 'Pièce demandée invalide.' }, null, req);
      }
      const buffer = await readBinaryBody(req, MAX_UPLOAD_BYTES);
      if (!buffer || buffer.length === 0) {
        return sendJson(res, 400, { error: 'Fichier vide.' }, null, req);
      }
      const safeName = sanitizeFilename(rawName);
      const fullPath = path.join(store.UPLOADS_PERMIS_DIR, safeName);
      fs.writeFileSync(fullPath, buffer);
      const updated = store.uploadClientPermisPiece(token, pieceKey, {
        url: `uploads/permis/${safeName}`,
        originalName: path.basename(rawName),
        filename: safeName,
        montantEstimeTravaux: searchParams.get('montant') ? Number(searchParams.get('montant')) : undefined,
      });
      return sendJson(res, 200, { dossier: updated }, null, req);
    }

    if (method === 'GET' && pathname === '/api/permis') {
      if (!requireStaff(req, res, ['admin', 'engineer', 'onac', 'mairie'])) return;
      return sendJson(res, 200, {
        dossiers: store.listPermisDossiers(),
        templates: store.PERMIS_CHECKLIST_TEMPLATES,
      });
    }

    if (method === 'POST' && pathname === '/api/permis') {
      const session = requireStaff(req, res, ['admin', 'engineer', 'onac', 'mairie']);
      if (!session) return;
      const body = await readJsonBody(req);
      const dossier = store.createPermisDossier(body, session.account.email || session.account.name || 'staff');
      return sendJson(res, 201, { dossier });
    }

    if (method === 'PATCH' && pathname.startsWith('/api/permis/')) {
      if (!requireStaff(req, res, ['admin', 'engineer', 'onac', 'mairie'])) return;
      const id = decodeURIComponent(pathname.slice('/api/permis/'.length));
      const body = await readJsonBody(req);
      const dossier = store.updatePermisDossier(id, body);
      if (!dossier) return sendJson(res, 404, { error: 'Dossier permis introuvable.' });
      return sendJson(res, 200, { dossier });
    }

    if (method === 'DELETE' && pathname.startsWith('/api/permis/')) {
      if (!requireStaff(req, res, ['admin'])) return;
      const id = decodeURIComponent(pathname.slice('/api/permis/'.length));
      const ok = store.deletePermisDossier(id);
      if (!ok) return sendJson(res, 404, { error: 'Dossier permis introuvable.' });
      return sendJson(res, 200, { deleted: true, id });
    }

    /* ==================== PROTECTED FILE UPLOADS & DELIVERABLES ==================== */
    if (method === 'POST' && pathname === '/api/uploads') {
      const rawScope = searchParams.get('scope');
      const scope =
        rawScope === 'deliverable' ? 'deliverable' : rawScope === 'permis' ? 'permis' : 'public';
      const allowedRoles =
        scope === 'permis' ? ['admin', 'engineer', 'onac', 'mairie'] : ['admin', 'engineer', 'onac'];
      if (!requireStaff(req, res, allowedRoles)) return;
      const rawName = decodeURIComponent(req.headers['x-filename'] || searchParams.get('filename') || 'fichier.bin');
      const buffer = await readBinaryBody(req, MAX_UPLOAD_BYTES);
      if (!buffer || buffer.length === 0) {
        return sendJson(res, 400, { error: 'Fichier vide.' });
      }

      const safeName = sanitizeFilename(rawName);
      const targetDir =
        scope === 'deliverable'
          ? store.UPLOADS_DELIVERABLES_DIR
          : scope === 'permis'
            ? store.UPLOADS_PERMIS_DIR
            : store.UPLOADS_PUBLIC_DIR;
      const fullPath = path.join(targetDir, safeName);
      fs.writeFileSync(fullPath, buffer);

      const url =
        scope === 'deliverable'
          ? `/api/deliverables/${encodeURIComponent(safeName)}`
          : scope === 'permis'
            ? `uploads/permis/${safeName}`
            : `uploads/public/${safeName}`;

      return sendJson(res, 201, {
        filename: safeName,
        originalName: path.basename(rawName),
        scope,
        size: buffer.length,
        url,
      });
    }

    // Download deliverable: requires EITHER authenticated staff OR valid signed HMAC client link
    if (method === 'GET' && pathname.startsWith('/api/deliverables/')) {
      const filename = path.basename(decodeURIComponent(pathname.slice('/api/deliverables/'.length)));
      const staffSession = getAuthenticatedStaff(req);
      const signedOk = auth.verifyDeliverableSignature(
        filename,
        searchParams.get('order'),
        searchParams.get('exp'),
        searchParams.get('sig')
      );
      if (!staffSession && !signedOk) {
        return sendJson(res, 401, { error: 'Lien de téléchargement expiré ou accès non autorisé.' });
      }

      const fullPath = path.join(store.UPLOADS_DELIVERABLES_DIR, filename);
      if (!fullPath.startsWith(store.UPLOADS_DELIVERABLES_DIR) || !fs.existsSync(fullPath)) {
        return sendJson(res, 404, { error: 'Livrable introuvable.' });
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(
        200,
        applySecurityHeaders(req, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'private, no-store',
        })
      );
      return fs.createReadStream(fullPath).pipe(res);
    }

    return sendJson(res, 404, { error: 'Endpoint API introuvable.' }, null, req);
  } catch (err) {
    const status = Number.isInteger(err.statusCode) ? err.statusCode : 500;
    if (status >= 500) {
      console.error('[API Error]', method, pathname, err.message);
    }
    return sendJson(res, status, { error: err.message || 'Erreur serveur interne.' }, null, req);
  }
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (urlObj.pathname.startsWith('/api/')) {
    handleApi(req, res, urlObj);
    return;
  }

  const filePath = resolveStaticFilePath(urlObj.pathname);
  if (!filePath) {
    res.writeHead(403, applySecurityHeaders(req, { 'Content-Type': 'text/plain; charset=utf-8' }));
    res.end('403 Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, applySecurityHeaders(req, { 'Content-Type': 'text/plain; charset=utf-8' }));
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(
      200,
      applySecurityHeaders(req, {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache',
      })
    );
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  const displayUrl = env.PUBLIC_BASE_URL || `http://${HOST}:${PORT}`;
  console.log(`SIDI-CAM serveur API + SQLite + Auth/RBAC démarré (${env.NODE_ENV}) sur http://${HOST}:${PORT}`);
  console.log(`  - URL publique     : ${displayUrl}`);
  console.log(`  - Base SQLite      : ${store.DB_PATH}`);
  console.log(`  - Vérificateur QR  : ${displayUrl}/verify.html`);
  console.log(`  - Back-Office Admin: ${displayUrl}/admin.html`);
});
