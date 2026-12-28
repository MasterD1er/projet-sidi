/**
 * SIDI-CAM — Module interactif FlexPlan (Modification à la carte)
 * Master Design SARL
 */
(function (global) {
  'use strict';

  let selectedPlanId = null;
  let selectedOptions = [];
  let optionNotes = {};

  function populatePlanSelect() {
    const { PLANS } = global.SIDICAM.data;
    const { getLang, formatDualPriceText } = global.SIDICAM.i18n;
    const lang = getLang();
    const select = document.getElementById('flexPlanSelect');
    if (!select) return;

    if (!selectedPlanId && PLANS.length > 0) {
      selectedPlanId = PLANS[0].id;
    }

    select.innerHTML = PLANS.map(
      (p) =>
        `<option value="${p.id}" ${p.id === selectedPlanId ? 'selected' : ''}>
          ${p.title[lang]} — ${p.surface} m² (${formatDualPriceText(p.price)})
        </option>`
    ).join('');
  }

  function renderOptions() {
    const { FLEXPLAN_OPTIONS } = global.SIDICAM.data;
    const { getLang, renderDualPriceHtml } = global.SIDICAM.i18n;
    const lang = getLang();
    const container = document.getElementById('flexOptionsContainer');
    if (!container) return;

    container.innerHTML = FLEXPLAN_OPTIONS.map((opt) => {
      const checked = selectedOptions.includes(opt.id);
      const currentNote = optionNotes[opt.id] || '';
      const notePrompt =
        lang === 'en'
          ? `Describe the expected FlexPlan adjustments for "${opt[lang].name}":`
          : `Décrivez les ajustements FlexPlan attendus pour « ${opt[lang].name} » :`;
      const notePlaceholder =
        lang === 'en'
          ? 'Specify room dimensions, layout changes, materials, openings...'
          : 'Précisez les cotes, modifications de pièces, ouvertures, matériaux souhaités...';
      return `
        <div class="flex-option-wrapper ${checked ? 'is-selected' : ''}">
          <label class="flex-option-card ${checked ? 'is-selected' : ''}">
            <div class="flex-option-left">
              <input type="checkbox" value="${opt.id}" ${checked ? 'checked' : ''} data-flex-opt />
              <div>
                <div class="flex-option-name">${opt[lang].name}</div>
                <div class="flex-option-desc">${opt[lang].desc}</div>
              </div>
            </div>
            <span class="flex-option-price">${renderDualPriceHtml(opt.price, { prefix: '+', variant: 'stacked' })}</span>
          </label>
          ${
            checked
              ? `<div class="flex-option-note-box">
                   <label class="flex-option-note-label" for="flexNote_${opt.id}">${notePrompt}</label>
                   <textarea
                     id="flexNote_${opt.id}"
                     class="flex-option-textarea"
                     data-flex-note="${opt.id}"
                     rows="2"
                     placeholder="${notePlaceholder}"
                   >${currentNote.replace(/</g, '&lt;')}</textarea>
                 </div>`
              : ''
          }
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-flex-opt]').forEach((cb) => {
      cb.addEventListener('change', () => {
        selectedOptions = Array.from(container.querySelectorAll('[data-flex-opt]:checked')).map(
          (el) => el.value
        );
        renderOptions();
        updateSummary();
      });
    });

    container.querySelectorAll('[data-flex-note]').forEach((ta) => {
      ta.addEventListener('input', () => {
        const optId = ta.getAttribute('data-flex-note');
        if (optId) optionNotes[optId] = ta.value;
      });
    });
  }

  function updateSummary() {
    const { PLANS, FLEXPLAN_OPTIONS } = global.SIDICAM.data;
    const { t, getLang, renderDualPriceHtml } = global.SIDICAM.i18n;
    const lang = getLang();

    const plan = PLANS.find((p) => p.id === selectedPlanId) || PLANS[0];
    if (!plan) return;

    const optionsTotal = selectedOptions.reduce((sum, id) => {
      const opt = FLEXPLAN_OPTIONS.find((o) => o.id === id);
      return sum + (opt ? opt.price : 0);
    }, 0);

    const grandTotal = plan.price + optionsTotal;

    document.getElementById('flexBasePrice').innerHTML = renderDualPriceHtml(plan.price, { variant: 'stacked' });
    document.getElementById('flexBaseName').textContent = `${plan.title[lang]} (${plan.id} · ${plan.surface} m²)`;
    document.getElementById('flexTotalPrice').innerHTML = renderDualPriceHtml(grandTotal, { variant: 'stacked' });

    const listEl = document.getElementById('flexSelectedList');
    if (selectedOptions.length === 0) {
      listEl.innerHTML = `<li style="opacity:0.72;">${t('flex.summary.none')}</li>`;
    } else {
      listEl.innerHTML = selectedOptions
        .map((id) => {
          const opt = FLEXPLAN_OPTIONS.find((o) => o.id === id);
          if (!opt) return '';
          return `<li><span>+ ${opt[lang].name}</span><strong>${renderDualPriceHtml(opt.price, { variant: 'compact' })}</strong></li>`;
        })
        .join('');
    }
  }

  function selectPlan(planId) {
    selectedPlanId = planId;
    populatePlanSelect();
    updateSummary();
  }

  function init() {
    populatePlanSelect();
    renderOptions();
    updateSummary();

    document.getElementById('flexPlanSelect').addEventListener('change', (e) => {
      selectedPlanId = e.target.value;
      updateSummary();
    });

    document.getElementById('addFlexToCartBtn').addEventListener('click', () => {
      const { PLANS, FLEXPLAN_OPTIONS } = global.SIDICAM.data;
      const { t, getLang } = global.SIDICAM.i18n;
      const lang = getLang();

      const plan = PLANS.find((p) => p.id === selectedPlanId) || PLANS[0];
      if (!plan) return;

      const optionsTotal = selectedOptions.reduce((sum, id) => {
        const opt = FLEXPLAN_OPTIONS.find((o) => o.id === id);
        return sum + (opt ? opt.price : 0);
      }, 0);

      const generalNotes = (document.getElementById('flexNotesInput').value || '').trim();
      const perOptionLines = selectedOptions
        .map((id) => {
          const txt = String(optionNotes[id] || '').trim();
          if (!txt) return '';
          const opt = FLEXPLAN_OPTIONS.find((o) => o.id === id);
          const label = opt ? opt[lang].name : id;
          return `• ${label} : ${txt}`;
        })
        .filter(Boolean);
      const notes = [...perOptionLines, generalNotes ? `Contraintes terrain : ${generalNotes}` : '']
        .filter(Boolean)
        .join(' | ');

      global.SIDICAM.cart.addItem({
        planId: plan.id,
        basePrice: plan.price,
        flexOptions: [...selectedOptions],
        flexOptionNotes: selectedOptions.reduce((acc, id) => {
          if (optionNotes[id] && optionNotes[id].trim()) acc[id] = optionNotes[id].trim();
          return acc;
        }, {}),
        notes,
        totalPrice: plan.price + optionsTotal,
      });

      global.SIDICAM.app.showToast(plan.title[lang] + ' (FlexPlan) — ' + t('catalog.card.btn.added'));
      global.SIDICAM.cart.openDrawer();
    });
  }

  function refreshLanguage() {
    populatePlanSelect();
    renderOptions();
    updateSummary();
  }

  global.SIDICAM = global.SIDICAM || {};
  global.SIDICAM.flexplan = { init, selectPlan, refreshLanguage };
})(window);
