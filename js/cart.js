/**
 * SIDI-CAM — Panier & Simulation de commande FCFA
 * Master Design SARL
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'sidicam_cart_v1';
  let items = [];
  let lastOrderRef = null;
  let lastOrderTotal = 0;
  let lastOrderContact = '';

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      items = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(items)) items = [];
    } catch (e) {
      items = [];
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      // ignore storage quota errors
    }
  }

  function addItem(entry) {
    items.push({
      uid: 'item-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      planId: entry.planId,
      packType: entry.packType || 'full',
      packLabel: entry.packLabel || '',
      basePrice: entry.basePrice,
      flexOptions: entry.flexOptions || [],
      notes: entry.notes || '',
      totalPrice: entry.totalPrice,
    });
    lastOrderRef = null;
    save();
    render();
  }

  function removeItem(uid) {
    items = items.filter((it) => it.uid !== uid);
    save();
    render();
  }

  function clear() {
    items = [];
    save();
    render();
  }

  function getSubtotal() {
    return items.reduce((sum, it) => sum + (Number(it.totalPrice) || 0), 0);
  }

  function render() {
    const { t, getLang, formatFCFA, formatDualPriceText, renderDualPriceHtml } = global.SIDICAM.i18n;
    const { PLANS, FLEXPLAN_OPTIONS, PAYMENT_CHANNELS } = global.SIDICAM.data;
    const lang = getLang();

    const badge = document.getElementById('cartCount');
    if (badge) badge.textContent = String(items.length);

    const container = document.getElementById('cartItemsContainer');
    const footer = document.getElementById('cartFooter');
    if (!container || !footer) return;

    if (lastOrderRef) {
      container.innerHTML = `
        <div class="cart-confirm-box">
          <h4 style="margin:0 0 8px;font-family:var(--font-display);text-transform:uppercase;">${t('cart.confirm.title')}</h4>
          <p style="margin:0;font-size:0.88rem;">${t('cart.confirm.desc', {
            ref: lastOrderRef,
            total: formatDualPriceText(lastOrderTotal),
          })}</p>
        </div>
      `;
      footer.innerHTML = `
        <div style="display:grid;gap:8px;">
          ${global.SIDICAM.app && global.SIDICAM.app.openTrackModal
            ? '<button type="button" class="btn btn-primary btn-block" id="cartTrackOrderBtn">Suivre ma commande →</button>'
            : ''}
          <button type="button" class="btn btn-outline btn-block" id="cartContinueBtn">${t('cart.empty.cta')}</button>
        </div>
      `;
      const trackBtn = document.getElementById('cartTrackOrderBtn');
      if (trackBtn) {
        trackBtn.addEventListener('click', () => {
          const ref = lastOrderRef;
          const contact = lastOrderContact;
          lastOrderRef = null;
          closeDrawer();
          global.SIDICAM.app.openTrackModal(ref, contact);
        });
      }
      const btn = document.getElementById('cartContinueBtn');
      if (btn) {
        btn.addEventListener('click', () => {
          lastOrderRef = null;
          closeDrawer();
        });
      }
      return;
    }

    if (items.length === 0) {
      container.innerHTML = `
        <div style="text-align:center;padding:36px 12px;">
          <h4 style="margin:0 0 8px;color:var(--md-anthracite-blue);">${t('cart.empty.title')}</h4>
          <p style="margin:0 0 18px;font-size:0.88rem;color:var(--md-warm-anthracite);">${t('cart.empty.desc')}</p>
          <a href="#catalogue" class="btn btn-primary btn-sm" id="cartBrowseLink">${t('cart.empty.cta')}</a>
        </div>
      `;
      footer.innerHTML = '';
      const link = document.getElementById('cartBrowseLink');
      if (link) link.addEventListener('click', closeDrawer);
      return;
    }

    container.innerHTML = items
      .map((item) => {
        const plan = PLANS.find((p) => p.id === item.planId);
        const title = plan ? plan.title[lang] : item.planId;
        const hasFlex = item.flexOptions && item.flexOptions.length > 0;
        const cleanDisplayNote = String(item.notes || '')
          .replace(/^\[[^\]]+\]\s*/, '')
          .trim();
        const optHtml =
          hasFlex || cleanDisplayNote
            ? `<ul class="cart-item-options">
                ${(item.flexOptions || [])
                  .map((optId) => {
                    const opt = FLEXPLAN_OPTIONS.find((o) => o.id === optId);
                    if (!opt) return '';
                    return `<li><span>+ ${opt[lang].name}</span> <strong style="float:right;">${formatDualPriceText(opt.price)}</strong></li>`;
                  })
                  .join('')}
                ${cleanDisplayNote ? `<li style="color:var(--md-warm-anthracite);font-style:italic;">"${escapeHtml(cleanDisplayNote)}"</li>` : ''}
              </ul>`
            : '';

        const formulaMeta = item.packLabel ? `${escapeHtml(item.packLabel)} · ` : '';

        return `
          <div class="cart-item">
            <div class="cart-item-head">
              <div class="cart-item-title">${escapeHtml(title)}</div>
              <div class="cart-item-price">${renderDualPriceHtml(item.totalPrice, { variant: 'stacked' })}</div>
            </div>
            <div class="cart-item-sub">${formulaMeta}${t('cart.item.base')}: ${formatDualPriceText(item.basePrice)} · ${escapeHtml(item.planId)}</div>
            ${optHtml}
            <button type="button" class="cart-remove-btn" data-remove-uid="${item.uid}">${t('cart.item.remove')}</button>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('[data-remove-uid]').forEach((btn) => {
      btn.addEventListener('click', () => removeItem(btn.getAttribute('data-remove-uid')));
    });

    const subtotal = getSubtotal();
    footer.innerHTML = `
      <div class="cart-subtotal-row">
        <span style="font-weight:700;color:var(--md-warm-anthracite);">${t('cart.subtotal')}</span>
        <strong class="cart-subtotal-val">${renderDualPriceHtml(subtotal, { variant: 'stacked' })}</strong>
      </div>
      <div style="display:grid;gap:8px;margin-bottom:12px;">
        <input type="text" id="cartClientName" class="filter-select" placeholder="Votre nom complet *" />
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <input type="tel" id="cartClientPhone" class="filter-select" placeholder="Tél / WhatsApp *" />
          <input type="text" id="cartClientCity" class="filter-select" placeholder="Ville (ex: Yaoundé)" />
        </div>
        <input type="email" id="cartClientEmail" class="filter-select" placeholder="Email pour reçu FCFA (optionnel)" />
      </div>
      <div style="margin-bottom:14px;">
        <label for="paymentMethodSelect" style="display:block;font-size:0.78rem;color:var(--md-warm-anthracite);margin-bottom:5px;">
          ${t('cart.payment.label')}
        </label>
        <select id="paymentMethodSelect" class="filter-select">
          ${PAYMENT_CHANNELS.map(
            (ch) => `<option value="${ch.id}">${escapeHtml(ch.label)}</option>`
          ).join('')}
        </select>
      </div>
      <div style="display:grid;gap:8px;">
        <button type="button" class="btn btn-primary btn-block" id="checkoutBtn">${t('cart.checkout')}</button>
        <button type="button" class="btn btn-outline btn-sm btn-block" id="clearCartBtn">${t('cart.clear')}</button>
      </div>
    `;

    document.getElementById('checkoutBtn').addEventListener('click', async () => {
      const nameInput = document.getElementById('cartClientName');
      const phoneInput = document.getElementById('cartClientPhone');
      const cityInput = document.getElementById('cartClientCity');
      const emailInput = document.getElementById('cartClientEmail');
      const paySelect = document.getElementById('paymentMethodSelect');
      const checkoutBtn = document.getElementById('checkoutBtn');

      const clientName = (nameInput?.value || '').trim();
      const clientPhone = (phoneInput?.value || '').trim();
      const clientCity = (cityInput?.value || '').trim() || 'Yaoundé';
      const clientEmail = (emailInput?.value || '').trim();
      const channelCode = paySelect?.value || 'mtn_momo';

      if (!clientName || !clientPhone) {
        global.SIDICAM.app.showToast('Veuillez renseigner votre nom et votre numéro de téléphone.');
        if (!clientName && nameInput) nameInput.focus();
        else if (phoneInput) phoneInput.focus();
        return;
      }

      const payloadItems = items.map((it) => {
        const plan = PLANS.find((p) => p.id === it.planId);
        const flexLabels = (it.flexOptions || []).map((optId) => {
          const opt = FLEXPLAN_OPTIONS.find((o) => o.id === optId);
          return opt ? `${opt.fr.name} (+${formatFCFA(opt.price)})` : optId;
        });
        return {
          planId: it.planId,
          planName: plan ? plan.title.fr : it.planId,
          flexOptions: flexLabels,
          notes: it.notes || '',
          totalPrice: it.totalPrice,
        };
      });

      if (checkoutBtn) {
        checkoutBtn.disabled = true;
        checkoutBtn.textContent = 'Initialisation du paiement FCFA...';
      }
      lastOrderTotal = getSubtotal();
      lastOrderContact = clientPhone;

      try {
        const res = await fetch('/api/payments/initiate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customer: { name: clientName, phone: clientPhone, email: clientEmail, city: clientCity },
            channel: channelCode,
            items: payloadItems,
          }),
        });
        if (!res.ok) throw new Error('Erreur initialisation paiement');
        const data = await res.json();
        items = [];
        save();
        if (data.checkoutUrl) {
          global.location.href = data.checkoutUrl;
          return;
        }
        lastOrderRef = data.ref || 'CMD-' + Math.floor(100000 + Math.random() * 900000);
        render();
      } catch (_) {
        lastOrderRef = 'SIDI-' + Math.floor(100000 + Math.random() * 900000);
        items = [];
        save();
        render();
      }
    });

    document.getElementById('clearCartBtn').addEventListener('click', clear);
  }

  function openDrawer() {
    document.getElementById('cartDrawer').classList.add('is-open');
    document.getElementById('globalBackdrop').classList.add('is-open');
  }

  function closeDrawer() {
    document.getElementById('cartDrawer')?.classList.remove('is-open');
    const planModalOpen = document.getElementById('planDetailModal')?.classList.contains('is-open');
    const b2bModalOpen = document.getElementById('b2bModal')?.classList.contains('is-open');
    if (!planModalOpen && !b2bModalOpen) {
      document.getElementById('globalBackdrop')?.classList.remove('is-open');
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function init() {
    load();
    render();
    const openBtn = document.getElementById('openCartBtn');
    const closeBtn = document.getElementById('closeCartBtn');
    if (openBtn) openBtn.addEventListener('click', openDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
  }

  global.SIDICAM = global.SIDICAM || {};
  global.SIDICAM.cart = { init, addItem, render, openDrawer, closeDrawer };
})(window);
