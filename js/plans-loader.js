/**
 * SIDI-CAM — Composant indépendant PlansLoader (Attente > 800 ms, Squelettes, Messages rotatifs, Timeout 8 s & CTA post-chargement)
 * Activé / désactivé via background.config.json (plansLoader.enabled).
 * Accessibilité : aria-live="polite", navigation clavier, zéro faux compte à rebours.
 */
(function (global) {
  'use strict';

  const FALLBACK_LOADER_CFG = {
    enabled: true,
    showDelayMs: 800,
    rotateIntervalMs: 3500,
    timeoutMs: 8000,
    skeletonCount: 6,
    messages: [
      'Votre futur plan se dessine…',
      'Un instant : nous préparons les maisons qui accueilleront toute votre famille.',
      'Chaque plan SIDI-CAM est pensé pour le climat et le mode de vie camerounais.',
      'Bientôt, une chambre pour chaque enfant et une véranda pour les soirées en famille.',
    ],
    timeoutMessage:
      'La connexion semble un peu lente. Nos plans certifiés restent accessibles : vous pouvez réessayer ou joindre directement un ingénieur Master Design.',
    retryLabel: 'Réessayer',
    whatsappLabel: 'Contacter sur WhatsApp',
    whatsappNumber: '237699048083',
    postLoadCta: {
      enabled: true,
      eyebrow: 'CONSTRUIT POUR DURER EN FAMILLE',
      text: 'Trouvez le plan qui rendra toute la famille heureuse',
      primaryLabel: 'Voir les plans',
      primaryHref: '#catalogue',
      secondaryLabel: 'Commander ce plan',
      secondaryHref: 'plan.html?id=MD-BTC-115',
    },
  };

  let showTimer = null;
  let rotateTimer = null;
  let timeoutTimer = null;
  let panelEl = null;
  let isShowing = false;
  let isCompleted = false;
  let msgIdx = 0;
  let activeCfg = FALLBACK_LOADER_CFG;
  let retryCallback = null;

  async function resolveLoaderConfig() {
    if (global.__SIDICAM_BG_CONFIG__ && global.__SIDICAM_BG_CONFIG__.plansLoader) {
      return global.__SIDICAM_BG_CONFIG__.plansLoader;
    }
    try {
      const res = await fetch('background.config.json', { cache: 'default' });
      if (res.ok) {
        const json = await res.json();
        global.__SIDICAM_BG_CONFIG__ = json;
        if (json.enabled === false) return { enabled: false };
        return json.plansLoader || FALLBACK_LOADER_CFG;
      }
    } catch (_) {}
    return FALLBACK_LOADER_CFG;
  }

  function clearAllTimers() {
    if (showTimer) {
      global.clearTimeout(showTimer);
      showTimer = null;
    }
    if (rotateTimer) {
      global.clearInterval(rotateTimer);
      rotateTimer = null;
    }
    if (timeoutTimer) {
      global.clearTimeout(timeoutTimer);
      timeoutTimer = null;
    }
  }

  function renderSkeletons(gridEl, count) {
    if (!gridEl) return;
    const cards = [];
    for (let i = 0; i < count; i++) {
      cards.push(`
        <div class="sidi-skeleton-card" aria-hidden="true">
          <div class="sidi-skeleton-shimmer sidi-skeleton-media"></div>
          <div class="sidi-skeleton-shimmer sidi-skeleton-line"></div>
          <div class="sidi-skeleton-shimmer sidi-skeleton-line sidi-skeleton-line--short"></div>
          <div class="sidi-skeleton-shimmer sidi-skeleton-line sidi-skeleton-line--price"></div>
        </div>
      `);
    }
    gridEl.innerHTML = cards.join('');
  }

  function showWaitingUI() {
    if (isCompleted || isShowing) return;
    const gridEl = document.getElementById('plansGrid');
    if (!gridEl || !gridEl.parentNode) return;
    isShowing = true;

    const msgs = Array.isArray(activeCfg.messages) && activeCfg.messages.length
      ? activeCfg.messages
      : FALLBACK_LOADER_CFG.messages;

    panelEl = document.createElement('div');
    panelEl.id = 'sidiPlansLoaderPanel';
    panelEl.className = 'sidi-loader-panel';
    panelEl.setAttribute('role', 'status');
    panelEl.setAttribute('aria-live', 'polite');
    panelEl.innerHTML = `
      <div class="sidi-loader-head">
        <span class="sidi-loader-eyebrow">SIDI-CAM · PRÉPARATION DU CATALOGUE</span>
      </div>
      <div class="sidi-loader-msg" id="sidiLoaderMsg">${msgs[0]}</div>
      <div class="sidi-loader-track" aria-hidden="true">
        <div class="sidi-loader-bar"></div>
      </div>
      <div class="sidi-loader-actions" id="sidiLoaderActions" hidden></div>
    `;

    gridEl.parentNode.insertBefore(panelEl, gridEl);
    renderSkeletons(gridEl, Number(activeCfg.skeletonCount) || 6);

    const msgEl = document.getElementById('sidiLoaderMsg');
    msgIdx = 0;
    rotateTimer = global.setInterval(() => {
      if (!msgEl || isCompleted) return;
      msgIdx = (msgIdx + 1) % msgs.length;
      msgEl.textContent = msgs[msgIdx];
    }, Number(activeCfg.rotateIntervalMs) || 3500);

    timeoutTimer = global.setTimeout(() => {
      if (!panelEl || isCompleted) return;
      if (msgEl) {
        msgEl.textContent = activeCfg.timeoutMessage || FALLBACK_LOADER_CFG.timeoutMessage;
      }
      const actionsEl = document.getElementById('sidiLoaderActions');
      if (actionsEl) {
        const waNum = String(activeCfg.whatsappNumber || '237699048083').replace(/\D+/g, '');
        const waHref = `https://wa.me/${encodeURIComponent(waNum)}?text=${encodeURIComponent(
          'Bonjour Master Design (SIDI-CAM), je souhaite consulter vos plans de maisons.'
        )}`;
        actionsEl.hidden = false;
        actionsEl.innerHTML = `
          <button type="button" class="btn btn-primary btn-sm" id="sidiLoaderRetryBtn">
            ${activeCfg.retryLabel || 'Réessayer'}
          </button>
          <a href="${waHref}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-light btn-sm">
            ${activeCfg.whatsappLabel || 'Contacter sur WhatsApp'} ↗
          </a>
        `;
        document.getElementById('sidiLoaderRetryBtn')?.addEventListener('click', () => {
          if (typeof retryCallback === 'function') {
            msgIdx = 0;
            if (msgEl) msgEl.textContent = msgs[0];
            actionsEl.hidden = true;
            retryCallback();
          } else {
            global.location.reload();
          }
        });
      }
    }, Number(activeCfg.timeoutMs) || 8000);
  }

  function renderPostLoadCta() {
    const cta = activeCfg.postLoadCta;
    if (!cta || cta.enabled === false) return;
    if (document.getElementById('sidiPostLoadCta')) return;
    const gridEl = document.getElementById('plansGrid');
    if (!gridEl || !gridEl.parentNode) return;

    const banner = document.createElement('div');
    banner.id = 'sidiPostLoadCta';
    banner.className = 'sidi-postload-cta';
    banner.innerHTML = `
      <div>
        <div class="sidi-postload-eyebrow">${cta.eyebrow || 'CONSTRUIT POUR DURER EN FAMILLE'}</div>
        <div class="sidi-postload-title">${cta.text || 'Trouvez le plan qui rendra toute la famille heureuse'}</div>
      </div>
      <div class="sidi-postload-btns">
        <a href="${cta.primaryHref || '#catalogue'}" class="btn btn-outline-light btn-sm">${cta.primaryLabel || 'Voir les plans'}</a>
        <a href="${cta.secondaryHref || 'plan.html?id=MD-BTC-115'}" class="btn btn-primary btn-sm">${cta.secondaryLabel || 'Commander ce plan'} →</a>
      </div>
    `;
    gridEl.parentNode.insertBefore(banner, gridEl.nextSibling);
  }

  function begin(onRetry) {
    if (global.SIDICAM_LOADER_ENABLED === false) return;
    isCompleted = false;
    isShowing = false;
    retryCallback = onRetry || null;
    clearAllTimers();

    resolveLoaderConfig().then((cfg) => {
      if (isCompleted || !cfg || cfg.enabled === false) return;
      activeCfg = cfg;
      const delay = Number(cfg.showDelayMs);
      const ms = Number.isFinite(delay) ? delay : 800;
      showTimer = global.setTimeout(showWaitingUI, ms);
    });
  }

  function complete() {
    isCompleted = true;
    clearAllTimers();
    if (panelEl) {
      const target = panelEl;
      panelEl = null;
      target.classList.add('is-leaving');
      global.setTimeout(() => {
        if (target.parentNode) target.parentNode.removeChild(target);
      }, 360);
    }
    isShowing = false;
    renderPostLoadCta();
  }

  global.SIDICAM_PLANS_LOADER = {
    begin,
    complete,
    _forceShowForTest: showWaitingUI,
  };
})(window);
