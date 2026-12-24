/**
 * SIDI-CAM Back-Office — Adaptateur de données & composants prix centralisés
 * Connecté aux sources uniques `src/config/pricing.js` et `src/data/plansData.js`.
 * Master Design SARL — Yaoundé, Cameroun
 */
(function (global) {
  'use strict';

  const html = global.htm.bind(global.React.createElement);
  const pricing = global.SIDICAM_PRICING;
  const plansData = global.SIDICAM_PLANS_DATA;
  const ratiosLib = global.SIDICAM_MATERIALS_RATIOS || {};

  if (!pricing || !plansData) {
    throw new Error('SIDI-CAM Admin: src/config/pricing.js et src/data/plansData.js doivent être chargés avant admin/data.js.');
  }

  /**
   * Composant React d'affichage monétaire conforme RULES.md :
   *  - Zone principale immuable en FCFA (emphase visuelle forte)
   *  - Équivalent USD complémentaire à côté
   */
  function DualPrice({ amount, suffix, prefix, light, stacked, className, fcfaClassName, usdClassName }) {
    const fcfaText = `${prefix || ''}${pricing.formatFCFA(amount, suffix)}`;
    const usdText = pricing.formatUSD(amount, suffix);
    const wrapCls = stacked
      ? `inline-flex flex-col items-end leading-tight ${className || ''}`
      : `inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 ${className || ''}`;
    const primaryCls =
      fcfaClassName ||
      `font-display font-bold ${light ? 'text-white' : 'text-[#042e38]'}`;
    const secondaryCls =
      usdClassName ||
      `font-sans text-[0.72em] font-semibold whitespace-nowrap ${
        light ? 'text-white/75' : 'text-[#6e695e]'
      }`;

    return html`
      <span className=${wrapCls} data-currency-primary="FCFA" data-currency-secondary="USD">
        <span className=${primaryCls}>${fcfaText}</span>
        <span className=${secondaryCls}>${usdText}</span>
      </span>
    `;
  }

  global.SIDICAM_ADMIN = {
    html,
    DualPrice,
    BRAND_PALETTE: pricing.BRAND_PALETTE,
    MODULE_NAMES: pricing.MODULE_NAMES,
    CURRENCY: pricing.CURRENCY,
    formatFCFA: pricing.formatFCFA,
    formatUSD: pricing.formatUSD,
    formatDualPriceText: pricing.formatDualPriceText,
    enrichFcfaText: pricing.enrichFcfaText,
    SIMULATOR_DEFAULTS: pricing.SIMULATOR_DEFAULTS,
    FLEXPLAN_BOUNDS: pricing.FLEXPLAN_BOUNDS,
    PACK_PRICING_DEFAULTS: pricing.PACK_PRICING_DEFAULTS,
    DOSSIER_FORMULAS: pricing.DOSSIER_FORMULAS,
    computeFormulaPrice: pricing.computeFormulaPrice,
    TYPOLOGIES: plansData.TYPOLOGIES,
    BIOCLIMATIC_CHOICES: plansData.BIOCLIMATIC_CHOICES,
    NORMS_CHOICES: plansData.NORMS_CHOICES,
    CONSTRUCTIVE_SYSTEMS: plansData.CONSTRUCTIVE_SYSTEMS,
    FOUNDATION_TYPES: plansData.FOUNDATION_TYPES,
    DELIVERABLE_LABELS: plansData.DELIVERABLE_LABELS,
    ORDER_STATUSES: plansData.ORDER_STATUSES,
    LEAD_STATUSES: plansData.LEAD_STATUSES,
    MUNICIPALITY_VERDICTS: plansData.MUNICIPALITY_VERDICTS,
    STAFF_STATUSES: plansData.STAFF_STATUSES,
    STAFF_ROLES: plansData.STAFF_ROLES,
    getStaffRoleMeta: plansData.getStaffRoleMeta,
    ENGINEERS_ONIGC: plansData.ENGINEERS_ONIGC,
    INITIAL_PROJECTS: plansData.SEED_PROJECTS,
    INITIAL_ORDERS: plansData.SEED_ORDERS,
    INITIAL_PRICING: pricing.DEFAULT_PRICING,
    GAMME_LABELS: pricing.GAMME_LABELS,
    MATRIX_CAPACITIES: pricing.MATRIX_CAPACITIES,
    DEFAULT_PRICING_MATRIX: pricing.DEFAULT_PRICING_MATRIX,
    computeMatrixPrice: pricing.computeMatrixPrice,
    classifyPlanGamme: pricing.classifyPlanGamme,
    CONSTRUCTIVE_SYSTEM_KEYS: ratiosLib.SYSTEM_RATIO_KEYS || [],
    DEFAULT_MATERIALS_RATIOS: ratiosLib.MATERIAL_RATIOS_PER_M2
      ? { bySystem: ratiosLib.MATERIAL_RATIOS_PER_M2 }
      : null,
    estimateKeyMaterials: ratiosLib.estimateKeyMaterials || null,
    INITIAL_USERS: plansData.SEED_USERS,
    createBlankProject: plansData.createBlankProject,
    getValidationBadgeLabel: plansData.getValidationBadgeLabel,
  };
})(window);
