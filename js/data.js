/**
 * SIDI-CAM — Adaptateur Front-Office connecté aux sources centralisées
 * (`src/config/pricing.js` et `src/data/plansData.js`).
 * Aucune donnée métier, tarifaire ou plan n'est codée en dur ici.
 * Master Design SARL — Yaoundé, Cameroun
 */
(function (global) {
  'use strict';

  const pricing = global.SIDICAM_PRICING;
  const plansData = global.SIDICAM_PLANS_DATA;

  if (!pricing || !plansData) {
    throw new Error('SIDI-CAM: src/config/pricing.js et src/data/plansData.js doivent être chargés avant js/data.js.');
  }

  global.SIDICAM = global.SIDICAM || {};
  global.SIDICAM.config = pricing;
  global.SIDICAM.data = {
    BRAND_PALETTE: pricing.BRAND_PALETTE,
    MODULE_NAMES: pricing.MODULE_NAMES,
    CURRENCY: pricing.CURRENCY,
    TYPOLOGIES: plansData.TYPOLOGIES,
    MATERIAL_TAGS: plansData.MATERIAL_TAGS,
    BIOCLIMATIC_CHOICES: plansData.BIOCLIMATIC_CHOICES,
    NORMS_CHOICES: plansData.NORMS_CHOICES,
    ENGINEERS_ONIGC: plansData.ENGINEERS_ONIGC,
    FLEXPLAN_OPTIONS: pricing.FLEXPLAN_OPTIONS,
    PRO_B2B_TIERS: pricing.PRO_B2B_TIERS,
    PAYMENT_CHANNELS: pricing.PAYMENT_CHANNELS,
    CATALOG_FILTER_BOUNDS: pricing.CATALOG_FILTER_BOUNDS,
    PACK_PRICING_DEFAULTS: pricing.PACK_PRICING_DEFAULTS,
    DOSSIER_FORMULAS: pricing.DOSSIER_FORMULAS,
    computeFormulaPrice: pricing.computeFormulaPrice,
    DEFAULT_PRICING: pricing.DEFAULT_PRICING,
    ACTIVE_PROMOTIONS: [],
    applyActivePromotion: pricing.applyActivePromotion,
    PLANS: plansData.getPublishedSeedFrontPlans(),
    SIMULATOR_CONFIG: pricing.computeSimulatorConfig(pricing.DEFAULT_PRICING),
    getValidationBadgeLabel: plansData.getValidationBadgeLabel,
  };
})(window);
