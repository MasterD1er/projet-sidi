/**
 * SIDI-CAM — Catalogue de plans e-commerce avec filtres dynamiques & modale détails
 * Master Design SARL
 */
(function (global) {
  'use strict';

  function getFilterBounds() {
    return (
      (global.SIDICAM && global.SIDICAM.data && global.SIDICAM.data.CATALOG_FILTER_BOUNDS) ||
      global.SIDICAM_PRICING.CATALOG_FILTER_BOUNDS
    );
  }

  const state = {
    search: '',
    typologies: [],
    maxSurface: 550,
    minLength: null,
    maxLength: null,
    minWidth: null,
    maxWidth: null,
    bedrooms: 'all',
    materials: [],
    maxBudget: 350000,
    sort: 'popular',
  };

  function renderFilterCheckboxes() {
    const { TYPOLOGIES, MATERIAL_TAGS } = global.SIDICAM.data;
    const lang = global.SIDICAM.i18n.getLang();

    const typWrap = document.getElementById('typologyFilters');
    if (typWrap) {
      typWrap.innerHTML = TYPOLOGIES.map(
        (item) => `
          <label class="check-row">
            <input type="checkbox" value="${item.id}" ${state.typologies.includes(item.id) ? 'checked' : ''} data-filter-typology />
            <span>${item[lang]}</span>
          </label>
        `
      ).join('');
      typWrap.querySelectorAll('[data-filter-typology]').forEach((cb) => {
        cb.addEventListener('change', () => {
          state.typologies = Array.from(typWrap.querySelectorAll('input:checked')).map((el) => el.value);
          renderGrid();
        });
      });
    }

    const matWrap = document.getElementById('materialFilters');
    if (matWrap) {
      matWrap.innerHTML = MATERIAL_TAGS.map(
        (item) => `
          <label class="check-row">
            <input type="checkbox" value="${item.id}" ${state.materials.includes(item.id) ? 'checked' : ''} data-filter-material />
            <span>${item[lang]}</span>
          </label>
        `
      ).join('');
      matWrap.querySelectorAll('[data-filter-material]').forEach((cb) => {
        cb.addEventListener('change', () => {
          state.materials = Array.from(matWrap.querySelectorAll('input:checked')).map((el) => el.value);
          renderGrid();
        });
      });
    }
  }

  function getFilteredPlans() {
    const { PLANS, TYPOLOGIES } = global.SIDICAM.data;
    const lang = global.SIDICAM.i18n.getLang();
    const q = state.search.trim().toLowerCase();

    const filtered = PLANS.filter((p) => {
      if (q) {
        const typLabel = (TYPOLOGIES.find((tp) => tp.id === p.typology) || {})[lang] || '';
        const haystack = [
          p.id,
          p.title.fr,
          p.title.en,
          p.dominantMaterial.fr,
          p.dominantMaterial.en,
          typLabel,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (state.typologies.length > 0 && !state.typologies.includes(p.typology)) return false;
      if (p.surface > state.maxSurface) return false;
      if (p.price > state.maxBudget) return false;

      if (state.minLength !== null && p.length < state.minLength) return false;
      if (state.maxLength !== null && p.length > state.maxLength) return false;
      if (state.minWidth !== null && p.width < state.minWidth) return false;
      if (state.maxWidth !== null && p.width > state.maxWidth) return false;

      if (state.bedrooms !== 'all') {
        const beds = Number(state.bedrooms);
        if (beds === 4) {
          if (p.bedrooms < 4) return false;
        } else if (p.bedrooms !== beds) {
          return false;
        }
      }

      if (state.materials.length > 0) {
        const hasMatch = state.materials.some((m) => p.materials.includes(m));
        if (!hasMatch) return false;
      }

      return true;
    });

    filtered.sort((a, b) => {
      switch (state.sort) {
        case 'price-asc':
          return a.price - b.price;
        case 'price-desc':
          return b.price - a.price;
        case 'surface-asc':
          return a.surface - b.surface;
        case 'surface-desc':
          return b.surface - a.surface;
        default:
          return a.popularRank - b.popularRank;
      }
    });

    return filtered;
  }

  function renderGrid() {
    const { t, getLang, renderDualPriceHtml } = global.SIDICAM.i18n;
    const { TYPOLOGIES, getValidationBadgeLabel, ACTIVE_PROMOTIONS, applyActivePromotion } = global.SIDICAM.data;
    const lang = getLang();
    const grid = document.getElementById('plansGrid');
    const countEl = document.getElementById('resultsCount');
    if (!grid) return;

    const plans = getFilteredPlans();
    if (countEl) {
      countEl.textContent = t('catalog.results.count', { n: plans.length });
    }

    if (plans.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3 style="margin:0 0 8px;color:var(--md-anthracite-blue);">${t('catalog.empty.title')}</h3>
          <p style="margin:0 0 18px;color:var(--md-warm-anthracite);">${t('catalog.empty.desc')}</p>
          <button type="button" class="btn btn-primary btn-sm" id="emptyResetBtn">${t('catalog.filters.reset')}</button>
        </div>
      `;
      const btn = document.getElementById('emptyResetBtn');
      if (btn) btn.addEventListener('click', resetFilters);
      return;
    }

    grid.innerHTML = plans
      .map((plan) => {
        const typObj = TYPOLOGIES.find((tp) => tp.id === plan.typology);
        const typLabel = typObj ? typObj[lang] : plan.typology;
        const bedsLabel = plan.bedrooms >= 4 ? '4+' : String(plan.bedrooms);
        const promoInfo =
          typeof applyActivePromotion === 'function'
            ? applyActivePromotion(plan.price, plan, ACTIVE_PROMOTIONS || [])
            : { finalPrice: plan.price, originalPrice: plan.price, discountPercent: 0, promo: null };
        const hasPromo = promoInfo.discountPercent > 0 && promoInfo.promo;

        return `
          <article class="plan-card is-clickable" data-plan-id="${plan.id}" tabindex="0" aria-label="Voir les détails de ${plan.title[lang]}">
            <div class="plan-media">
              <img src="${plan.image}" alt="${plan.title[lang]}" loading="lazy" style="object-position:${plan.imagePosition || '50% 50%'};" />
              <div class="plan-badges-top">
                <span class="tech-badge tech-badge--onigc">${getValidationBadgeLabel(plan, lang)}</span>
                <span class="tech-badge tech-badge--material">${plan.dominantMaterial[lang]}</span>
                ${hasPromo ? `<span class="tech-badge tech-badge--promo">-${promoInfo.discountPercent} % • ${promoInfo.promo.nom_evenement}</span>` : ''}
              </div>
              <span class="plan-ref">${plan.id}</span>
            </div>

            <div class="plan-body">
              <div class="plan-typology">${typLabel}</div>
              <h3 class="plan-title">${plan.title[lang]}</h3>

              <div class="plan-metrics">
                <div class="metric-item">
                  <span class="metric-label">${t('catalog.card.surface')}</span>
                  <span class="metric-val">${plan.surface} m²</span>
                </div>
                <div class="metric-item">
                  <span class="metric-label">${t('catalog.card.footprint')}</span>
                  <span class="metric-val">${plan.length} × ${plan.width} m</span>
                </div>
                <div class="metric-item">
                  <span class="metric-label">${t('catalog.card.bedrooms')}</span>
                  <span class="metric-val">${bedsLabel}</span>
                </div>
              </div>

              <div class="plan-pack">${plan.pack[lang]}</div>

              <div class="plan-price-row">
                <span style="font-size:0.78rem;color:var(--md-warm-anthracite);">DWG + PDF + DQE</span>
                <div style="text-align:right;">
                  ${hasPromo ? `<div class="plan-price-old">${renderDualPriceHtml(promoInfo.originalPrice, { variant: 'compact' })}</div>` : ''}
                  <strong class="plan-price">${renderDualPriceHtml(promoInfo.finalPrice, { variant: 'stacked' })}</strong>
                </div>
              </div>

              <div class="plan-actions">
                <button type="button" class="btn btn-outline btn-sm" data-action="flex" data-id="${plan.id}">
                  ${t('catalog.card.btn.flex')}
                </button>
                <button type="button" class="btn btn-outline btn-sm" data-action="details" data-id="${plan.id}">
                  ${t('catalog.card.btn.details')}
                </button>
                <button type="button" class="btn btn-primary btn-sm btn-add" data-action="add" data-id="${plan.id}">
                  ${t('catalog.card.btn.add')}
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    // Clicking anywhere on a model card navigates to its dedicated detail page (plan.html?id=...)
    grid.querySelectorAll('.plan-card[data-plan-id]').forEach((card) => {
      const id = card.getAttribute('data-plan-id');
      const goToDetail = () => {
        global.location.href = `plan.html?id=${encodeURIComponent(id)}`;
      };
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-action="add"], [data-action="flex"]')) return;
        goToDetail();
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target === card) {
          goToDetail();
        }
      });
    });

    grid.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const action = btn.getAttribute('data-action');
        const id = btn.getAttribute('data-id');
        if (action === 'add') {
          e.stopPropagation();
          const plan = plans.find((p) => p.id === id);
          if (!plan) return;
          const promoInfo =
            typeof applyActivePromotion === 'function'
              ? applyActivePromotion(plan.price, plan, ACTIVE_PROMOTIONS || [])
              : { finalPrice: plan.price };
          global.SIDICAM.cart.addItem({
            planId: plan.id,
            basePrice: promoInfo.finalPrice,
            flexOptions: [],
            totalPrice: promoInfo.finalPrice,
          });
          global.SIDICAM.app.showToast(plan.title[lang] + ' — ' + t('catalog.card.btn.added'));
        } else if (action === 'flex') {
          e.stopPropagation();
          global.SIDICAM.flexplan.selectPlan(id);
          document.getElementById('flexplan').scrollIntoView({ behavior: 'smooth' });
        } else if (action === 'details') {
          e.stopPropagation();
          global.location.href = `plan.html?id=${encodeURIComponent(id)}`;
        }
      });
    });
  }

  function openPlanModal(planId) {
    const { PLANS, TYPOLOGIES } = global.SIDICAM.data;
    const { t, getLang, renderDualPriceHtml } = global.SIDICAM.i18n;
    const lang = getLang();
    const plan = PLANS.find((p) => p.id === planId);
    if (!plan) return;

    const typLabel = (TYPOLOGIES.find((tp) => tp.id === plan.typology) || {})[lang] || plan.typology;

    document.getElementById('modalPlanTitle').textContent = `${plan.title[lang]} (${plan.id})`;
    document.getElementById('planModalBody').innerHTML = `
      <div>
        <img src="${plan.image}" alt="${plan.title[lang]}" class="modal-img" />
        <div class="plan-metrics" style="margin-bottom:14px;">
          <div class="metric-item">
            <span class="metric-label">${t('catalog.card.surface')}</span>
            <span class="metric-val">${plan.surface} m²</span>
          </div>
          <div class="metric-item">
            <span class="metric-label">${t('catalog.card.footprint')}</span>
            <span class="metric-val">${plan.length} × ${plan.width} m</span>
          </div>
          <div class="metric-item">
            <span class="metric-label">${t('catalog.card.bedrooms')}</span>
            <span class="metric-val">${plan.bedrooms >= 4 ? '4+' : plan.bedrooms}</span>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;background:var(--md-bg-subtle);border-radius:var(--radius-sm);margin-bottom:14px;">
          <span style="font-weight:600;font-size:0.88rem;">${typLabel}</span>
          <strong style="font-family:var(--font-display);font-size:1.35rem;color:var(--md-anthracite-blue);">${renderDualPriceHtml(plan.price, { variant: 'stacked' })}</strong>
        </div>
        <div style="display:grid;gap:8px;">
          <button type="button" class="btn btn-primary btn-block" id="modalAddCartBtn">${t('modal.btn.add')}</button>
          <button type="button" class="btn btn-outline btn-block" id="modalFlexBtn">${t('modal.btn.flex')}</button>
        </div>
      </div>

      <div>
        <div class="modal-block">
          <h4>${t('modal.compliance')}</h4>
          <p style="margin:0;font-size:0.88rem;">${plan.compliance[lang]}</p>
        </div>
        <div class="modal-block">
          <h4>${t('modal.bioclimatic')}</h4>
          <p style="margin:0;font-size:0.88rem;">${plan.bioclimaticNote[lang]}</p>
        </div>
        <div class="modal-block">
          <h4>${t('modal.deliverables')}</h4>
          <ul class="modal-list">
            ${plan.deliverables[lang].map((d) => `<li>${d}</li>`).join('')}
          </ul>
        </div>
        <div class="modal-block" style="margin-bottom:0;">
          <h4>${t('modal.rooms')}</h4>
          <ul class="modal-list">
            ${plan.rooms[lang].map((r) => `<li>${r}</li>`).join('')}
          </ul>
        </div>
      </div>
    `;

    document.getElementById('modalAddCartBtn').addEventListener('click', () => {
      global.SIDICAM.cart.addItem({
        planId: plan.id,
        basePrice: plan.price,
        flexOptions: [],
        totalPrice: plan.price,
      });
      closePlanModal();
      global.SIDICAM.cart.openDrawer();
    });

    document.getElementById('modalFlexBtn').addEventListener('click', () => {
      closePlanModal();
      global.SIDICAM.flexplan.selectPlan(plan.id);
      document.getElementById('flexplan').scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('planDetailModal').classList.add('is-open');
    document.getElementById('globalBackdrop').classList.add('is-open');
  }

  function closePlanModal() {
    document.getElementById('planDetailModal').classList.remove('is-open');
    if (!document.getElementById('cartDrawer').classList.contains('is-open')) {
      document.getElementById('globalBackdrop').classList.remove('is-open');
    }
  }

  function resetFilters() {
    const bounds = getFilterBounds();
    state.search = '';
    state.typologies = [];
    state.maxSurface = bounds.maxSurface;
    state.minLength = null;
    state.maxLength = null;
    state.minWidth = null;
    state.maxWidth = null;
    state.bedrooms = 'all';
    state.materials = [];
    state.maxBudget = bounds.maxBudget;
    state.sort = 'popular';

    document.getElementById('searchInput').value = '';
    document.getElementById('maxSurfaceRange').value = String(bounds.maxSurface);
    document.getElementById('surfaceReadout').textContent = `≤ ${bounds.maxSurface} m²`;
    document.getElementById('minLengthInput').value = '';
    document.getElementById('maxLengthInput').value = '';
    document.getElementById('minWidthInput').value = '';
    document.getElementById('maxWidthInput').value = '';
    document.getElementById('maxBudgetRange').value = String(bounds.maxBudget);
    document.getElementById('budgetReadout').innerHTML = global.SIDICAM.i18n.renderDualPriceHtml(bounds.maxBudget, { variant: 'compact' });
    document.getElementById('sortSelect').value = 'popular';

    document.querySelectorAll('#bedroomFilters .bed-pill').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.beds === 'all');
    });

    renderFilterCheckboxes();
    renderGrid();
  }

  function filterBySurfaceCeiling(surface) {
    const bounds = getFilterBounds();
    resetFilters();
    const ceiling = Math.min(bounds.maxSurface, Math.max(80, Math.ceil((surface + 40) / 10) * 10));
    state.maxSurface = ceiling;
    document.getElementById('maxSurfaceRange').value = String(ceiling);
    document.getElementById('surfaceReadout').textContent = `≤ ${ceiling} m²`;
    renderGrid();
    document.getElementById('catalogue').scrollIntoView({ behavior: 'smooth' });
  }

  function init() {
    const { renderDualPriceHtml } = global.SIDICAM.i18n;
    const bounds = getFilterBounds();
    state.maxSurface = bounds.maxSurface;
    state.maxBudget = bounds.maxBudget;

    const surfEl = document.getElementById('maxSurfaceRange');
    if (surfEl) {
      surfEl.min = String(bounds.minSurface);
      surfEl.max = String(bounds.maxSurface);
      surfEl.step = String(bounds.surfaceStep);
      surfEl.value = String(bounds.maxSurface);
    }
    const surfReadout = document.getElementById('surfaceReadout');
    if (surfReadout) surfReadout.textContent = `≤ ${bounds.maxSurface} m²`;

    const budEl = document.getElementById('maxBudgetRange');
    if (budEl) {
      budEl.min = String(bounds.minBudget);
      budEl.max = String(bounds.maxBudget);
      budEl.step = String(bounds.budgetStep);
      budEl.value = String(bounds.maxBudget);
    }
    const budReadout = document.getElementById('budgetReadout');
    if (budReadout) budReadout.innerHTML = renderDualPriceHtml(bounds.maxBudget, { variant: 'compact' });

    renderFilterCheckboxes();

    document.getElementById('searchInput').addEventListener('input', (e) => {
      state.search = e.target.value;
      renderGrid();
    });

    document.getElementById('maxSurfaceRange').addEventListener('input', (e) => {
      state.maxSurface = Number(e.target.value);
      document.getElementById('surfaceReadout').textContent = `≤ ${state.maxSurface} m²`;
      renderGrid();
    });

    const parseDim = (val) => (val === '' ? null : Number(val));
    document.getElementById('minLengthInput').addEventListener('input', (e) => {
      state.minLength = parseDim(e.target.value);
      renderGrid();
    });
    document.getElementById('maxLengthInput').addEventListener('input', (e) => {
      state.maxLength = parseDim(e.target.value);
      renderGrid();
    });
    document.getElementById('minWidthInput').addEventListener('input', (e) => {
      state.minWidth = parseDim(e.target.value);
      renderGrid();
    });
    document.getElementById('maxWidthInput').addEventListener('input', (e) => {
      state.maxWidth = parseDim(e.target.value);
      renderGrid();
    });

    document.querySelectorAll('#bedroomFilters .bed-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.bedrooms = btn.dataset.beds;
        document.querySelectorAll('#bedroomFilters .bed-pill').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        renderGrid();
      });
    });

    document.getElementById('maxBudgetRange').addEventListener('input', (e) => {
      state.maxBudget = Number(e.target.value);
      document.getElementById('budgetReadout').innerHTML = renderDualPriceHtml(state.maxBudget, { variant: 'compact' });
      renderGrid();
    });

    document.getElementById('sortSelect').addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderGrid();
    });

    document.getElementById('resetFiltersBtn').addEventListener('click', resetFilters);

    // Mobile filter drawer controls
    const filterPanel = document.getElementById('filterPanel');
    document.getElementById('openFiltersBtn').addEventListener('click', () => {
      filterPanel.classList.add('is-open');
    });
    document.getElementById('closeFiltersBtn').addEventListener('click', () => {
      filterPanel.classList.remove('is-open');
    });

    document.getElementById('closePlanModalBtn').addEventListener('click', closePlanModal);

    renderGrid();
  }

  function refreshLanguage() {
    renderFilterCheckboxes();
    renderGrid();
    document.getElementById('budgetReadout').innerHTML = global.SIDICAM.i18n.renderDualPriceHtml(state.maxBudget, { variant: 'compact' });
  }

  global.SIDICAM = global.SIDICAM || {};
  global.SIDICAM.catalog = {
    init,
    refreshLanguage,
    closePlanModal,
    filterBySurfaceCeiling,
  };
})(window);
