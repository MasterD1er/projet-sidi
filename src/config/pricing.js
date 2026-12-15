/**
 * SIDI-CAM — Configuration centralisée : Charte, Constantes des 5 modules, Devise FCFA/USD,
 * Référentiel Matériaux & Zones, Simulateur, FlexPlan, Offre Pro/B2B et Canaux de paiement.
 * Source de vérité unique (UMD : compatible Node.js CommonJS + Navigateur).
 * Master Design SARL — Yaoundé, Cameroun ("Design your future")
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SIDICAM_PRICING = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ==================== 1. CHARTE GRAPHIQUE OFFICIELLE ==================== */
  const BRAND_PALETTE = Object.freeze({
    anthraciteBlue: '#042e38',
    darkCyan: '#3d879b',
    warmAnthracite: '#6e695e',
    neutralGray: '#939598',
    surfaceDark: '#333334',
    white: '#ffffff',
  });

  /* ==================== 2. NOMS EXACTS FIGÉS DES 5 MODULES ==================== */
  const MODULE_NAMES = Object.freeze({
    platform: 'SIDI-CAM',
    flexPlan: 'FlexPlan',
    municipalityVerifier: 'Vérificateur Mairie',
    onigcValidation: 'validation ONIGC',
    onacValidation: 'validation ONAC',
  });

  /* ==================== 3. DEVISE PRINCIPALE FCFA + COMPLÉMENT USD ==================== */
  const CURRENCY = Object.freeze({
    primaryCode: 'FCFA',
    primaryIso: 'XAF',
    secondaryCode: 'USD',
    fcfaPerUsd: 600, // Taux indicatif de référence zone CEMAC (1 USD ≈ 600 FCFA)
  });

  function formatNumber(amount) {
    const num = Math.round(Number(amount) || 0);
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function formatFCFA(amount, suffix) {
    return `${formatNumber(amount)} ${CURRENCY.primaryCode}${suffix || ''}`;
  }

  function toUSD(fcfaAmount) {
    const val = (Number(fcfaAmount) || 0) / CURRENCY.fcfaPerUsd;
    if (val === 0) return 0;
    if (Math.abs(val) < 10) return Number(val.toFixed(2));
    return Math.round(val);
  }

  function formatUSD(fcfaAmount, suffix) {
    const usd = toUSD(fcfaAmount);
    const formatted =
      Number.isInteger(usd)
        ? usd.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
        : usd.toFixed(2);
    return `≈ ${formatted} ${CURRENCY.secondaryCode}${suffix || ''}`;
  }

  function formatDualPriceText(amount, options) {
    const opts = options || {};
    const prefix = opts.prefix || '';
    const suffix = opts.suffix || '';
    return `${prefix}${formatFCFA(amount, suffix)} (${formatUSD(amount, suffix)})`;
  }

  /**
   * Enrichit tout libellé contenant un montant en FCFA (ex. "(+15 000 FCFA)" ou "(120 000 FCFA/mois)")
   * en y ajoutant l'équivalent USD complémentaire s'il n'est pas déjà présent.
   */
  function enrichFcfaText(text) {
    const str = String(text == null ? '' : text);
    if (!str || /\bUSD\b/i.test(str)) return str;
    return str.replace(/(\+?\s*\d[\d\s\u00a0]*)\s*FCFA(\/[^\s)]+)?/g, (match, rawNum, rawSuffix) => {
      const num = Number(String(rawNum).replace(/[^\d]/g, ''));
      if (!num) return match;
      const suffix = rawSuffix || '';
      return `${match} · ${formatUSD(num, suffix)}`;
    });
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Génère un bloc HTML standardisé avec :
   *  - Zone dédiée immuable en FCFA (emphase visuelle dominante)
   *  - Équivalent USD complémentaire affiché à côté
   */
  function renderDualPriceHtml(amount, options) {
    const opts = options || {};
    const prefix = opts.prefix || '';
    const suffix = opts.suffix || '';
    const variant = opts.variant || 'inline'; // 'inline' | 'stacked' | 'light' | 'compact'
    const extraClass = opts.className ? ` ${opts.className}` : '';
    const classes = `md-price-dual md-price-dual--${variant}${extraClass}`;
    return `<span class="${escapeHtml(classes)}" data-currency-primary="${CURRENCY.primaryCode}" data-currency-secondary="${CURRENCY.secondaryCode}"><span class="md-price-fcfa">${escapeHtml(prefix + formatFCFA(amount, suffix))}</span><span class="md-price-usd">${escapeHtml(formatUSD(amount, suffix))}</span></span>`;
  }

  /* ==================== 4. RÉFÉRENTIEL MATÉRIAUX & ZONES CAMEROUN ==================== */
  const DEFAULT_PRICING = {
    materials: [
      { id: 'ciment', name: 'Ciment CPJ 42.5 / CEM II', unit: 'Sac 50 kg', price: 5200, isPercent: false, note: 'Référence dépôt Yaoundé / Douala' },
      { id: 'acier', name: 'Acier HA FeE500 (ferraillage)', unit: 'Tonne (1 000 kg)', price: 685000, isPercent: false, note: 'Ø8, Ø10, Ø12, Ø14 certifié' },
      { id: 'parpaing', name: 'Parpaing creux 15×20×40', unit: 'Unité', price: 475, isPercent: false, note: 'Agglo vibré dosé 250 kg/m³' },
      { id: 'btc', name: 'Bloc de Terre Comprimée (BTC)', unit: 'Unité (29×14×10 cm)', price: 240, isPercent: false, note: 'Terre latéritique stabilisée 6%' },
      { id: 'sable', name: 'Sable fin Sanaga / carrière', unit: 'Camion 18 m³', price: 195000, isPercent: false, note: 'Propre, lavé pour béton armé' },
      { id: 'gravier', name: 'Gravier concassé 5/15 - 15/25', unit: 'Camion 18 m³', price: 325000, isPercent: false, note: 'Granulats carrière agréée' },
      { id: 'bois', name: 'Bois de charpente local traité', unit: 'm³', price: 185000, isPercent: false, note: 'Ayous / Tali / Azobé sec' },
      { id: 'maindoeuvre', name: 'Ratio Main-d’œuvre Gros Œuvre', unit: '% du coût matériaux', price: 34, isPercent: true, note: 'Équipes qualifiées encadrées' },
    ],
    zones: [
      { id: 'yde', name: 'Yaoundé & Centre Urbain', coeff: 1.05, transportNote: 'Proximité carrières & dépôts' },
      { id: 'dla', name: 'Douala & Littoral', coeff: 1.08, transportNote: 'Fondations renforcées (nappe)' },
      { id: 'ouest', name: 'Ouest (Bafoussam, Dschang)', coeff: 0.96, transportNote: 'Ressources pierre/BTC abondantes' },
      { id: 'sud', name: 'Sud & Côte (Kribi, Ebolowa)', coeff: 1.02, transportNote: 'Traitement anti-humidité bois/acier' },
      { id: 'nord', name: 'Adamaoua / Nord (Ngaoundéré, Garoua)', coeff: 1.12, transportNote: 'Surcoût fret ciment & acier' },
    ],
  };

  /* ==================== 5. SIMULATEUR BUDGÉTAIRE CHANTIER ==================== */
  const SIMULATOR_DEFAULTS = {
    baseRatePerSqm: {
      'plain-pied': 215000,
      r1: 245000,
      r2r3: 275000,
    },
    systemMultiplier: {
      parpaing: 1.0,
      btc: 0.91,
      standing: 1.32,
    },
    locationMultiplier: {
      metropole: 1.06,
      region: 0.94,
    },
    breakdownShares: {
      parpaing: { gros: 0.36, murs: 0.28, second: 0.36 },
      btc: { gros: 0.35, murs: 0.24, second: 0.41 },
      standing: { gros: 0.32, murs: 0.25, second: 0.43 },
    },
    materialWeights: {
      ciment: 0.35,
      acier: 0.30,
      parpaing: 0.20,
      btc: 0.15,
    },
    surfaceBounds: {
      min: 50,
      max: 600,
      step: 5,
      defaultValue: 120,
    },
    adminCalibration: {
      minSurface: 60,
      maxSurface: 360,
      step: 5,
      defaultSurface: 115,
      cementBagsPerSqm: 1.8,
      steelTonsPerSqm: 0.012,
      btcUnitsPerSqm: 35,
      miscPerSqm: 28000,
    },
  };

  function getDefaultMaterialPrice(materialId) {
    const found = DEFAULT_PRICING.materials.find((m) => m.id === materialId);
    return found ? Number(found.price) : 0;
  }

  function getDefaultZoneCoeff(zoneId) {
    const found = DEFAULT_PRICING.zones.find((z) => z.id === zoneId);
    return found ? Number(found.coeff) : 1;
  }

  /**
   * Calibre le simulateur public à partir du référentiel prix FCFA et des coefficients de zone.
   */
  function computeSimulatorConfig(pricing) {
    const src = pricing || DEFAULT_PRICING;
    const mats = new Map((src.materials || DEFAULT_PRICING.materials).map((m) => [m.id, Number(m.price)]));
    const zones = new Map((src.zones || DEFAULT_PRICING.zones).map((z) => [z.id, Number(z.coeff)]));

    const defCiment = getDefaultMaterialPrice('ciment');
    const defAcier = getDefaultMaterialPrice('acier');
    const defParpaing = getDefaultMaterialPrice('parpaing');
    const defBtc = getDefaultMaterialPrice('btc');
    const defLabor = getDefaultMaterialPrice('maindoeuvre');

    const cimentRatio = (mats.get('ciment') || defCiment) / defCiment;
    const acierRatio = (mats.get('acier') || defAcier) / defAcier;
    const parpaingRatio = (mats.get('parpaing') || defParpaing) / defParpaing;
    const btcRatio = (mats.get('btc') || defBtc) / defBtc;
    const laborFactor = (1 + (mats.get('maindoeuvre') || defLabor) / 100) / (1 + defLabor / 100);

    const w = SIMULATOR_DEFAULTS.materialWeights;
    const marketIndex =
      (w.ciment * cimentRatio + w.acier * acierRatio + w.parpaing * parpaingRatio + w.btc * btcRatio) * laborFactor;

    const btcBase = SIMULATOR_DEFAULTS.systemMultiplier.btc;
    const btcRelative = Math.max(
      0.75,
      Math.min(1.08, btcBase * (0.7 + 0.3 * (btcRatio / Math.max(0.2, parpaingRatio))))
    );

    const yde = zones.get('yde') || getDefaultZoneCoeff('yde');
    const dla = zones.get('dla') || getDefaultZoneCoeff('dla');
    const ouest = zones.get('ouest') || getDefaultZoneCoeff('ouest');
    const sud = zones.get('sud') || getDefaultZoneCoeff('sud');
    const nord = zones.get('nord') || getDefaultZoneCoeff('nord');

    return {
      baseRatePerSqm: {
        'plain-pied': Math.round((SIMULATOR_DEFAULTS.baseRatePerSqm['plain-pied'] * marketIndex) / 500) * 500,
        r1: Math.round((SIMULATOR_DEFAULTS.baseRatePerSqm.r1 * marketIndex) / 500) * 500,
        r2r3: Math.round((SIMULATOR_DEFAULTS.baseRatePerSqm.r2r3 * marketIndex) / 500) * 500,
      },
      systemMultiplier: {
        parpaing: SIMULATOR_DEFAULTS.systemMultiplier.parpaing,
        btc: Number(btcRelative.toFixed(3)),
        standing: SIMULATOR_DEFAULTS.systemMultiplier.standing,
      },
      locationMultiplier: {
        metropole: Number(((yde + dla) / 2).toFixed(3)),
        region: Number(((ouest + sud + nord) / 3).toFixed(3)),
      },
      zones: src.zones || DEFAULT_PRICING.zones,
      breakdownShares: SIMULATOR_DEFAULTS.breakdownShares,
    };
  }

  /* ==================== 6. OPTIONS FLEXPLAN & TARIFICATION PACKS ==================== */
  const FLEXPLAN_BOUNDS = Object.freeze({
    min: 5000,
    max: 35000,
    step: 5000,
  });

  const FLEXPLAN_OPTIONS = [
    {
      id: 'redistribution',
      price: 15000,
      fr: {
        name: 'Redistribution intérieure',
        desc: 'Réagencement des cloisons, cuisine ouverte/fermée ou inversion sens de séjour.',
      },
      en: {
        name: 'Interior layout adjustment',
        desc: 'Partition reconfiguration, open/closed kitchen, or living area mirroring.',
      },
    },
    {
      id: 'fondation',
      price: 20000,
      fr: {
        name: 'Adaptation au sol / fondation',
        desc: 'Recalcul semelles & soubassement selon portance réelle ou terrain en pente.',
      },
      en: {
        name: 'Soil & foundation adaptation',
        desc: 'Recalculated footings & plinth for actual bearing capacity or sloped plot.',
      },
    },
    {
      id: 'facade',
      price: 15000,
      fr: {
        name: 'Modification de façade',
        desc: 'Ajustement brise-soleil, parements pierre/BTC ou géométrie des baies.',
      },
      en: {
        name: 'Facade modification',
        desc: 'Updated shading louvers, stone/CEB cladding, or window proportions.',
      },
    },
    {
      id: 'vues3d',
      price: 10000,
      fr: {
        name: 'Vues 3D supplémentaires',
        desc: 'Pack de 4 rendus photoréalistes extérieurs et intérieurs haute définition.',
      },
      en: {
        name: 'Additional 3D views',
        desc: 'Pack of 4 high-definition exterior and interior photorealistic renders.',
      },
    },
  ];

  function buildDefaultFlexOptions(priceOverrides) {
    const overrides = priceOverrides || {};
    const result = {};
    FLEXPLAN_OPTIONS.forEach((opt) => {
      result[opt.id] = {
        active: true,
        price: typeof overrides[opt.id] === 'number' ? overrides[opt.id] : opt.price,
        label: opt.fr.name,
      };
    });
    return result;
  }

  const PACK_PRICING_DEFAULTS = Object.freeze({
    defaultFullPack: 95000,
    defaultArchiOnly: 60000,
    defaultCalcOnly: 35000,
    archiOnlyRatio: 0.65,
    calcOnlyRatio: 0.4,
    step: 5000,
  });

  const DOSSIER_FORMULAS = [
    {
      id: 'full',
      priceField: 'priceFullPack',
      ratio: 1,
      fr: {
        title: 'Dossier Complet Prêt à Bâtir',
        desc: 'Plans archi PDF + CAO DWG + Note calcul RSA + DQE FCFA',
        summary: 'Pack standard prêt à bâtir',
        cartTag: '',
      },
      en: {
        title: 'Full Permit & Execution Pack',
        desc: 'Arch plans PDF + CAD DWG + RSA Structural note + FCFA BOQ',
        summary: 'Standard ready-to-build pack',
        cartTag: '',
      },
    },
    {
      id: 'archi',
      priceField: 'priceArchiOnly',
      ratio: PACK_PRICING_DEFAULTS.archiOnlyRatio,
      fr: {
        title: 'Plans architecturaux seuls',
        desc: 'Plans d’architecture cotés (PDF) + Source CAO modifiable (DWG)',
        summary: 'Plans architecturaux seuls',
        cartTag: '[Plans architecturaux seuls]',
      },
      en: {
        title: 'Architectural Plans Only',
        desc: 'Dimensioned architectural plans (PDF) + editable CAD source (DWG)',
        summary: 'Architectural plans only',
        cartTag: '[Architectural Plans Only]',
      },
    },
    {
      id: 'calc',
      priceField: 'priceCalcOnly',
      ratio: PACK_PRICING_DEFAULTS.calcOnlyRatio,
      fr: {
        title: 'Note de calcul Structure & DQE seuls',
        desc: 'Dimensionnement Eurocodes/CEMAC + Ferraillage + DQE',
        summary: 'Note de calcul Structure & DQE seuls',
        cartTag: '[Note de calcul Structure & DQE seuls]',
      },
      en: {
        title: 'Structural & BOQ Study Only',
        desc: 'Eurocodes/CEMAC sizing + Reinforcement + Itemized BOQ',
        summary: 'Structural & BOQ study only',
        cartTag: '[Structural & BOQ Study Only]',
      },
    },
  ];

  function computeFormulaPrice(project, formulaId) {
    const formula = DOSSIER_FORMULAS.find((f) => f.id === formulaId) || DOSSIER_FORMULAS[0];
    const fullPrice = Number(project && project.priceFullPack) || 0;
    const explicit = Number(project && project[formula.priceField]) || 0;
    if (explicit > 0) return explicit;
    if (formula.id === 'full') return fullPrice;
    const raw = fullPrice * formula.ratio;
    return Math.round(raw / 250) * 250;
  }

  /* ==================== 7. OFFRE PRO / B2B ==================== */
  const PRO_B2B_TIERS = [
    {
      id: 'artisan',
      i18nPrefix: 'pro.tier1',
      monthlyPrice: 35000,
      featured: false,
      customQuote: false,
    },
    {
      id: 'promoteur',
      i18nPrefix: 'pro.tier2',
      monthlyPrice: 120000,
      featured: true,
      customQuote: false,
    },
    {
      id: 'collectivites',
      i18nPrefix: 'pro.tier3',
      monthlyPrice: null,
      featured: false,
      customQuote: true,
    },
  ];

  /* ==================== 8. CANAUX DE PAIEMENT FCFA ==================== */
  const PAYMENT_CHANNELS = [
    {
      id: 'mtn_momo',
      label: 'MTN Mobile Money (MoMo)',
      shortCode: 'MTN',
      dotClass: 'dot-mtn',
      hint: 'Validation USSD *126# (Cameroun)',
    },
    {
      id: 'orange_money',
      label: 'Orange Money',
      shortCode: 'OM',
      dotClass: 'dot-om',
      hint: 'Validation USSD #150# (Cameroun)',
    },
    {
      id: 'card',
      label: 'Carte Visa / Mastercard',
      shortCode: 'VISA',
      dotClass: 'dot-card',
      hint: 'Paiement 3D-Secure international & diaspora',
    },
    {
      id: 'bank',
      label: 'Virement bancaire',
      shortCode: 'RIB',
      dotClass: 'dot-bank',
      hint: 'Compte Master Design SARL — Yaoundé',
    },
  ];

  const CHANNEL_LABELS = PAYMENT_CHANNELS.reduce((acc, ch) => {
    acc[ch.id] = ch.label;
    return acc;
  }, {});

  /* ==================== 9. BORNES DES FILTRES CATALOGUE ==================== */
  const CATALOG_FILTER_BOUNDS = Object.freeze({
    minSurface: 60,
    maxSurface: 550,
    surfaceStep: 10,
    minBudget: 45000,
    maxBudget: 350000,
    budgetStep: 5000,
    startingPlanPrice: 45000,
  });

  /* ==================== 10. MENTIONS LÉGALES & FISCALES DES REÇUS ==================== */
  const RECEIPT_LEGAL = Object.freeze({
    companyName: 'Master Design SARL',
    city: 'Yaoundé, Cameroun',
    slogan: 'Design your future',
    niu: 'M061812710852Z',
    taxRegime: 'Impôt Général Synthétique, exonéré de TVA',
    legalNotice:
      "Ce reçu numérique certifié (HMAC-SHA256) a pleine valeur probante au titre de la Loi n° 2010/021 régissant le commerce électronique au Cameroun. Toute falsification ou usage frauduleux de ce justificatif est passible de poursuites pénales conformément à la Loi n° 2010/012 relative à la cybersécurité et à la cybercriminalité. Les dossiers techniques livrés (plans, notes de calcul, DQE) sont protégés par l'Accord de Bangui (OAPI) : usage strictement limité à une seule construction, toute revente ou diffusion est interdite.",
  });

  /* ==================== 11. ASSISTANT COMMERCIAL & GUIDAGE (CHATBOT) ==================== */
  const CHATBOT_CONFIG = Object.freeze({
    assistantName: 'Conseiller SIDI-CAM',
    companyName: 'Master Design SARL',
    whatsappNumber: '237699048083',
    whatsappDisplay: '+237 699 04 80 83',
    supportEmail: 'contact@masterdesign1.com',
    deliveryDelay: '48h–72h ouvrées',
  });

  return {
    BRAND_PALETTE,
    MODULE_NAMES,
    CURRENCY,
    RECEIPT_LEGAL,
    CHATBOT_CONFIG,
    formatNumber,
    formatFCFA,
    toUSD,
    formatUSD,
    formatDualPriceText,
    enrichFcfaText,
    renderDualPriceHtml,
    DEFAULT_PRICING,
    SIMULATOR_DEFAULTS,
    getDefaultMaterialPrice,
    getDefaultZoneCoeff,
    computeSimulatorConfig,
    FLEXPLAN_BOUNDS,
    FLEXPLAN_OPTIONS,
    buildDefaultFlexOptions,
    PACK_PRICING_DEFAULTS,
    DOSSIER_FORMULAS,
    computeFormulaPrice,
    PRO_B2B_TIERS,
    PAYMENT_CHANNELS,
    CHANNEL_LABELS,
    CATALOG_FILTER_BOUNDS,
  };
});
