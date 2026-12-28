/**
 * SIDI-CAM — Point d'entrée principal connecté à l'API SQLite
 * Master Design SARL — Yaoundé, Cameroun
 */
(function (global) {
  'use strict';

  let toastTimer = null;

  function showToast(msg) {
    const el = document.getElementById('toastNotice');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('is-visible');
    }, 3200);
  }

  function openB2bModal(tierName) {
    const modal = document.getElementById('b2bModal');
    const backdrop = document.getElementById('globalBackdrop');
    const tierInput = document.getElementById('b2bTierInput');
    if (!modal) return;
    if (tierInput) tierInput.value = tierName || 'Offre Pro / B2B';
    modal.classList.add('is-open');
    if (backdrop) backdrop.classList.add('is-open');
  }

  function closeB2bModal() {
    const modal = document.getElementById('b2bModal');
    const backdrop = document.getElementById('globalBackdrop');
    if (modal) modal.classList.remove('is-open');
    const cartOpen = document.getElementById('cartDrawer')?.classList.contains('is-open');
    const planOpen = document.getElementById('planDetailModal')?.classList.contains('is-open');
    const trackOpen = document.getElementById('trackOrderModal')?.classList.contains('is-open');
    if (backdrop && !cartOpen && !planOpen && !trackOpen) {
      backdrop.classList.remove('is-open');
    }
  }

  function openTrackModal(prefillOrderId, prefillContact) {
    const modal = document.getElementById('trackOrderModal');
    const backdrop = document.getElementById('globalBackdrop');
    if (!modal) return;
    const idEl = document.getElementById('trackOrderIdInput');
    const contactEl = document.getElementById('trackContactInput');
    if (prefillOrderId && idEl) idEl.value = prefillOrderId;
    if (prefillContact && contactEl) contactEl.value = prefillContact;
    modal.classList.add('is-open');
    if (backdrop) backdrop.classList.add('is-open');
    if (prefillOrderId && prefillContact) {
      submitTrackOrder(prefillOrderId, prefillContact);
    }
  }

  function closeTrackModal() {
    const modal = document.getElementById('trackOrderModal');
    const backdrop = document.getElementById('globalBackdrop');
    if (modal) modal.classList.remove('is-open');
    const cartOpen = document.getElementById('cartDrawer')?.classList.contains('is-open');
    const planOpen = document.getElementById('planDetailModal')?.classList.contains('is-open');
    const b2bOpen = document.getElementById('b2bModal')?.classList.contains('is-open');
    if (backdrop && !cartOpen && !planOpen && !b2bOpen) {
      backdrop.classList.remove('is-open');
    }
  }

  function escTrack(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function submitTrackOrder(orderId, contact) {
    const resultEl = document.getElementById('trackOrderResult');
    const submitBtn = document.getElementById('trackSubmitBtn');
    if (!resultEl) return;
    if (submitBtn) submitBtn.disabled = true;
    resultEl.innerHTML = '<div style="font-size:0.86rem;color:var(--md-warm-anthracite);">Recherche du dossier en cours...</div>';
    try {
      const res = await fetch('/api/public/track-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, contact }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.order) {
        resultEl.innerHTML = `<div style="padding:12px 14px;border-radius:6px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:0.84rem;font-weight:600;">${escTrack(data.error || 'Commande introuvable.')}</div>`;
        return;
      }
      const o = data.order;
      const { renderDualPriceHtml } = global.SIDICAM.i18n;
      const { MODULE_NAMES } = global.SIDICAM.data;
      const stepIndex = o.status === 'Livré' ? 3 : o.status === 'En modification' ? 2 : 1;
      const stepStyle = (n) =>
        `padding:8px 10px;border-radius:6px;font-size:0.74rem;font-weight:700;text-align:center;border:1px solid ${
          n <= stepIndex ? '#3d879b' : 'rgba(4,46,56,0.15)'
        };background:${n <= stepIndex ? 'rgba(61,135,155,0.14)' : '#f5f7f8'};color:${
          n <= stepIndex ? '#042e38' : '#6e695e'
        };`;

      const hasReadyDownloads = Array.isArray(o.deliverables) && o.deliverables.some((d) => d.downloadUrl);
      const deliverablesHtml =
        o.status === 'Livré' || hasReadyDownloads
          ? `<div style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(4,46,56,0.12);">
              <div style="font-size:0.78rem;font-weight:700;text-transform:uppercase;color:#042e38;margin-bottom:8px;">Téléchargement sécurisé du dossier (liens valables 30 min)</div>
              ${
                o.deliverables && o.deliverables.length > 0
                  ? (() => {
                      const caoItems = o.deliverables.filter((d) => String(d.key || '').startsWith('dwg:') && d.downloadUrl);
                      const otherItems = o.deliverables.filter((d) => !(String(d.key || '').startsWith('dwg:') && d.downloadUrl));
                      const caoSelectorHtml =
                        caoItems.length > 1
                          ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:#f5f7f8;border-radius:6px;margin-bottom:6px;font-size:0.82rem;flex-wrap:wrap;">
                               <span>✓ <strong>Source CAO modifiable</strong></span>
                               <div style="display:flex;align-items:center;gap:6px;">
                                 <select id="clientCaoFormatSelect" style="padding:4px 8px;border-radius:5px;border:1px solid rgba(4,46,56,0.25);font-size:0.75rem;background:#ffffff;">
                                   ${caoItems.map((c) => `<option value="${escTrack(c.downloadUrl)}">${escTrack(c.formatLabel || c.filename)}</option>`).join('')}
                                 </select>
                                 <a id="clientCaoDownloadLink" href="${escTrack(caoItems[0].downloadUrl)}" class="btn btn-primary btn-sm" style="padding:5px 10px;font-size:0.75rem;">Télécharger</a>
                               </div>
                             </div>`
                          : caoItems
                              .map(
                                (d) =>
                                  `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:#f5f7f8;border-radius:6px;margin-bottom:6px;font-size:0.82rem;">
                                     <span>✓ ${escTrack(d.label)}</span>
                                     <a href="${escTrack(d.downloadUrl)}" class="btn btn-primary btn-sm" style="padding:5px 10px;font-size:0.75rem;">Télécharger</a>
                                   </div>`
                              )
                              .join('');
                      const othersHtml = otherItems
                        .map((d) =>
                          d.downloadUrl
                            ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:#f5f7f8;border-radius:6px;margin-bottom:6px;font-size:0.82rem;">
                                 <span>✓ ${escTrack(d.label)}</span>
                                 <a href="${escTrack(d.downloadUrl)}" class="btn btn-primary btn-sm" style="padding:5px 10px;font-size:0.75rem;">Télécharger</a>
                               </div>`
                            : `<div style="padding:7px 10px;background:#f5f7f8;border-radius:6px;margin-bottom:6px;font-size:0.8rem;color:#6e695e;">📄 ${escTrack(d.label)} (${escTrack(d.filename)})</div>`
                        )
                        .join('');
                      return caoSelectorHtml + othersHtml;
                    })()
                  : '<div style="font-size:0.82rem;color:#6e695e;">Dossier livré — contactez Master Design si vous souhaitez un renvoi par email.</div>'
              }
            </div>`
          : `<div style="margin-top:12px;padding:10px 12px;border-radius:6px;background:rgba(61,135,155,0.09);font-size:0.8rem;color:#042e38;">
               ⏳ Les liens de téléchargement sécurisés apparaîtront ici dès que l’ingénieur référent aura validé et livré le dossier final.
             </div>`;

      resultEl.innerHTML = `
        <div style="border:1px solid rgba(4,46,56,0.16);border-top:3px solid #3d879b;border-radius:8px;padding:16px;background:#ffffff;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div>
              <div style="font-family:var(--font-display);font-size:1.1rem;color:#042e38;">${escTrack(o.id)} · ${escTrack(o.planName)}</div>
              <div style="font-size:0.8rem;color:#6e695e;">${escTrack(o.client)} (${escTrack(o.city)}) · ${escTrack(o.date)}</div>
            </div>
            <strong style="font-family:var(--font-display);font-size:1.15rem;color:#042e38;">${renderDualPriceHtml(o.amount, { variant: 'stacked' })}</strong>
          </div>

          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px;">
            <div style="${stepStyle(1)}">1. Payé / Enregistré</div>
            <div style="${stepStyle(2)}">2. Adaptation FlexPlan</div>
            <div style="${stepStyle(3)}">3. Dossier Livré</div>
          </div>

          <div style="margin-top:12px;font-size:0.82rem;color:#333334;display:grid;gap:4px;">
            <div><strong>Ingénieur référent :</strong> ${escTrack(o.engineer)}</div>
            <div><strong>Paiement :</strong> ${escTrack(o.payment)} · <strong>Statut actuel :</strong> <span style="color:#3d879b;font-weight:700;">${escTrack(o.status)}</span></div>
            ${o.qrCodeId ? `<div><strong>${escTrack(MODULE_NAMES.municipalityVerifier)} (QR) :</strong> ${escTrack(o.qrCodeId)} — <a href="verify.html?order=${encodeURIComponent(o.id)}" target="_blank" rel="noopener noreferrer" style="color:#3d879b;font-weight:700;">Ouvrir le certificat Mairie ↗</a></div>` : ''}
            ${o.flexOptions && o.flexOptions.length > 0 ? `<div><strong>Options FlexPlan :</strong> ${escTrack(o.flexOptions.join(', '))}</div>` : ''}
          </div>
          ${deliverablesHtml}
          ${(() => {
            const p = o.permisDossier;
            if (p) {
              const total = p.piecesProgress ? p.piecesProgress.total : 6;
              const provided = p.piecesProgress ? p.piecesProgress.provided : 0;
              const isComplete = Boolean(p.isComplete) || p.statut === 'depose' || p.statut === 'en_instruction' || p.statut === 'valide';
              const counterText = isComplete
                ? `${provided} / ${total} pièces — Dossier complet`
                : p.isOverdue
                  ? `${provided} / ${total} pièces — Délai dépassé (vous pouvez toujours compléter votre dossier pour le soumettre)`
                  : `${provided} / ${total} pièces — J-${Math.max(0, Number(p.daysRemaining || 0))} pour compléter`;
              const btnLabel = isComplete ? 'Accusé de réception & QR ↗' : 'Compléter mon dossier ↗';
              return `<div style="margin-top:12px;padding:12px;border-radius:8px;border:1px solid rgba(61,135,155,0.35);background:rgba(61,135,155,0.08);">
                <div style="font-size:0.78rem;font-weight:800;text-transform:uppercase;color:#042e38;">Mes Dossiers de Permis (${escTrack(p.numeroDossier)})</div>
                <div style="font-size:0.8rem;color:#333334;margin:4px 0 8px;">${escTrack(counterText)}</div>
                <a href="verify-permis.html?token=${encodeURIComponent(p.qrCodeToken)}&client=1" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="padding:6px 12px;font-size:0.76rem;">${btnLabel}</a>
              </div>`;
            }
            return `<div style="margin-top:12px;padding:12px;border-radius:8px;border:1px dashed rgba(4,46,56,0.25);background:#f9fbfb;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <div style="font-size:0.8rem;color:#042e38;"><strong>Mes Dossiers de Permis :</strong> Préparez votre dossier (Permis d'implanter / bâtir) même si toutes vos pièces ne sont pas encore réunies.</div>
              <button type="button" id="initClientPermisBtn" class="btn btn-outline btn-sm" style="padding:6px 12px;font-size:0.76rem;">Démarrer mon dossier Permis</button>
            </div>`;
          })()}
        </div>
      `;
      const caoSelect = document.getElementById('clientCaoFormatSelect');
      const caoDlLink = document.getElementById('clientCaoDownloadLink');
      if (caoSelect && caoDlLink) {
        caoSelect.addEventListener('change', () => {
          caoDlLink.href = caoSelect.value;
        });
      }
      const initPermisBtn = document.getElementById('initClientPermisBtn');
      if (initPermisBtn) {
        initPermisBtn.addEventListener('click', async () => {
          initPermisBtn.disabled = true;
          initPermisBtn.textContent = 'Création…';
          try {
            const r = await fetch('/api/public/permis/client-dossier', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ orderId, contact, typePermis: 'implanter' }),
            });
            if (r.ok) {
              await submitTrackOrder(orderId, contact);
            }
          } finally {
            initPermisBtn.disabled = false;
          }
        });
      }
    } catch (_) {
      resultEl.innerHTML = '<div style="font-size:0.84rem;color:#991b1b;">Impossible de joindre le serveur de suivi.</div>';
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function hydrateFromApi() {
    if (global.location && global.location.protocol === 'file:') return;
    try {
      const slowMs = Number(new URLSearchParams(global.location.search).get('testSlow3g') || 0);
      if (slowMs > 0 && slowMs <= 15000) {
        await new Promise((r) => setTimeout(r, slowMs));
      }
      const res = await fetch('/api/public/bootstrap', { cache: 'no-store' });
      if (!res.ok) return;
      const payload = await res.json();
      if (Array.isArray(payload.plans) && payload.plans.length > 0) {
        global.SIDICAM.data.PLANS = payload.plans;
        const heroPlanCount = document.querySelector('.hero-stat-val');
        if (heroPlanCount) {
          heroPlanCount.textContent = `${payload.plans.length}+`;
        }
      }
      if (payload.simulatorConfig) {
        global.SIDICAM.data.SIMULATOR_CONFIG = payload.simulatorConfig;
      }
      global.SIDICAM.data.ACTIVE_PROMOTIONS = Array.isArray(payload.activePromotions)
        ? payload.activePromotions
        : [];
    } catch (_) {
      // Graceful fallback to static js/data.js dataset
    }
  }

  function bindGlobalUi() {
    // Language switcher
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        global.SIDICAM.i18n.setLang(btn.dataset.lang);
      });
    });

    // Mobile nav toggle
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mainNav = document.getElementById('mainNav');
    if (mobileMenuBtn && mainNav) {
      mobileMenuBtn.addEventListener('click', () => {
        mainNav.classList.toggle('is-open');
      });
      mainNav.querySelectorAll('a').forEach((a) => {
        a.addEventListener('click', () => mainNav.classList.remove('is-open'));
      });
    }

    // Backdrop dismisses modals & drawer
    const backdrop = document.getElementById('globalBackdrop');
    if (backdrop) {
      backdrop.addEventListener('click', () => {
        global.SIDICAM.cart.closeDrawer();
        global.SIDICAM.catalog.closePlanModal();
        closeB2bModal();
        closeTrackModal();
      });
    }

    // Escape key closes overlays
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        global.SIDICAM.cart.closeDrawer();
        global.SIDICAM.catalog.closePlanModal();
        closeB2bModal();
        closeTrackModal();
        document.getElementById('filterPanel')?.classList.remove('is-open');
      }
    });

    // Order tracking modal controls
    document.getElementById('openTrackOrderBtn')?.addEventListener('click', () => openTrackModal());
    document.getElementById('closeTrackOrderBtn')?.addEventListener('click', closeTrackModal);
    document.getElementById('trackOrderForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const orderId = document.getElementById('trackOrderIdInput')?.value.trim() || '';
      const contact = document.getElementById('trackContactInput')?.value.trim() || '';
      submitTrackOrder(orderId, contact);
    });

    // Pro / B2B CTA opens real demo request modal persisted in SQLite
    document.querySelectorAll('.pro-cta-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const card = btn.closest('.pro-card');
        const tier = card?.querySelector('h3')?.textContent?.trim() || 'Offre Pro / B2B';
        openB2bModal(tier);
      });
    });

    const closeB2bBtn = document.getElementById('closeB2bModalBtn');
    if (closeB2bBtn) closeB2bBtn.addEventListener('click', closeB2bModal);

    const b2bForm = document.getElementById('b2bLeadForm');
    if (b2bForm) {
      b2bForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('b2bSubmitBtn');
        const body = {
          tier: document.getElementById('b2bTierInput')?.value || 'Offre Pro / B2B',
          name: document.getElementById('b2bNameInput')?.value.trim() || '',
          organization: document.getElementById('b2bOrgInput')?.value.trim() || '',
          phone: document.getElementById('b2bPhoneInput')?.value.trim() || '',
          city: document.getElementById('b2bCityInput')?.value.trim() || '',
          email: document.getElementById('b2bEmailInput')?.value.trim() || '',
          message: document.getElementById('b2bMsgInput')?.value.trim() || '',
        };
        if (submitBtn) submitBtn.disabled = true;
        try {
          const res = await fetch('/api/leads', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
          if (!res.ok) throw new Error('Envoi impossible');
          b2bForm.reset();
          closeB2bModal();
          showToast(global.SIDICAM.i18n.t('pro.toast'));
        } catch (_) {
          showToast('Impossible de joindre le serveur. Réessayez dans un instant.');
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }
  }

  function renderStaticPricingWidgets() {
    const { PLANS, PRO_B2B_TIERS, CATALOG_FILTER_BOUNDS } = global.SIDICAM.data;
    const { renderDualPriceHtml, getLang, t } = global.SIDICAM.i18n;
    const lang = getLang();

    const heroMinEl = document.getElementById('heroMinPrice');
    if (heroMinEl) {
      const minPlanPrice =
        Array.isArray(PLANS) && PLANS.length > 0
          ? Math.min(...PLANS.map((p) => Number(p.price) || CATALOG_FILTER_BOUNDS.startingPlanPrice))
          : CATALOG_FILTER_BOUNDS.startingPlanPrice;
      heroMinEl.innerHTML = renderDualPriceHtml(minPlanPrice, { variant: 'stacked-left' });
    }

    const monthlySuffix = lang === 'en' ? '/month' : '/mois';
    PRO_B2B_TIERS.forEach((tier) => {
      const el = document.querySelector(`[data-pro-tier="${tier.id}"]`);
      if (!el) return;
      if (tier.customQuote || tier.monthlyPrice == null) {
        el.textContent = t(`${tier.i18nPrefix}.price`);
      } else {
        el.innerHTML = renderDualPriceHtml(tier.monthlyPrice, {
          suffix: monthlySuffix,
          variant: 'stacked-left',
        });
      }
    });
  }

  global.SIDICAM_ON_LANG_CHANGE = function () {
    renderStaticPricingWidgets();
    global.SIDICAM.catalog.refreshLanguage();
    global.SIDICAM.flexplan.refreshLanguage();
    global.SIDICAM.simulator.calculate();
    global.SIDICAM.cart.render();
  };

  document.addEventListener('DOMContentLoaded', async () => {
    const loader = global.SIDICAM_PLANS_LOADER;
    if (loader && typeof loader.begin === 'function') {
      loader.begin(async () => {
        await hydrateFromApi();
        renderStaticPricingWidgets();
        global.SIDICAM.catalog.init();
        loader.complete();
      });
    }
    await hydrateFromApi();
    bindGlobalUi();
    renderStaticPricingWidgets();
    global.SIDICAM.cart.init();
    global.SIDICAM.catalog.init();
    if (loader && typeof loader.complete === 'function') {
      loader.complete();
    }
    global.SIDICAM.flexplan.init();
    global.SIDICAM.simulator.init();

    // Auto-open order tracker when coming back from a paid FCFA receipt
    const params = new URLSearchParams(global.location.search);
    const trackId = params.get('track');
    const trackContact = params.get('contact');
    if (trackId) {
      openTrackModal(trackId, trackContact || '');
    }
  });

  global.SIDICAM = global.SIDICAM || {};
  global.SIDICAM.app = { showToast, openB2bModal, closeB2bModal, openTrackModal, closeTrackModal };
})(window);
