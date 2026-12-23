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

  /* ==================== 12. MATRICE DE PRIX IA (GAMME × CAPACITÉ) ==================== */
  const GAMME_LABELS = Object.freeze({
    economique: 'Économique (Essentiel)',
    standard: 'Standard (Confort)',
    luxe: 'Luxe / VIP (Prestige)',
  });

  const MATRIX_CAPACITIES = Object.freeze([
    { id: '2ch', label: '2 chambres' },
    { id: '3ch', label: '3 chambres' },
    { id: '4ch', label: '4 chambres' },
    { id: '5plus', label: '5+ chambres' },
  ]);

  const DEFAULT_PRICING_MATRIX = {
    duplexBonusPercent: 18,
    calcOnlyRatio: 0.37,
    archiOnlyRatio: 0.65,
    grid: {
      economique: { '2ch': 45000, '3ch': 65000, '4ch': 85000, '5plus': 110000 },
      standard: { '2ch': 80000, '3ch': 105000, '4ch': 140000, '5plus': 185000 },
      luxe: { '2ch': 135000, '3ch': 175000, '4ch': 230000, '5plus': 310000 },
    },
  };

  function resolveCapacityKey(bedrooms) {
    const b = Number(bedrooms) || 0;
    if (b <= 2) return '2ch';
    if (b === 3) return '3ch';
    if (b === 4) return '4ch';
    return '5plus';
  }

  function computeMatrixPrice(matrix, gamme, bedrooms, typology) {
    const m = matrix && matrix.grid ? matrix : DEFAULT_PRICING_MATRIX;
    const gKey = m.grid[gamme] ? gamme : 'standard';
    const capKey = resolveCapacityKey(bedrooms);
    const base = Number(m.grid[gKey][capKey]) || Number(DEFAULT_PRICING_MATRIX.grid.standard['3ch']);
    const typ = String(typology || '').toLowerCase();
    const isMultiLevel = typ.includes('duplex') || typ.includes('r+1') || typ.includes('r+2') || typ.includes('r+3') || typ.includes('immeuble');
    const bonusPct = isMultiLevel ? Number(m.duplexBonusPercent ?? DEFAULT_PRICING_MATRIX.duplexBonusPercent) : 0;
    const rawFull = base * (1 + bonusPct / 100);
    const priceFullPack = Math.ceil(rawFull / 1000) * 1000;
    const calcRatio = Number(m.calcOnlyRatio ?? DEFAULT_PRICING_MATRIX.calcOnlyRatio);
    const archiRatio = Number(m.archiOnlyRatio ?? DEFAULT_PRICING_MATRIX.archiOnlyRatio);
    const priceCalcOnly = Math.ceil((priceFullPack * calcRatio) / 1000) * 1000;
    const priceArchiOnly = Math.ceil((priceFullPack * archiRatio) / 1000) * 1000;
    return {
      gamme: gKey,
      capacityKey: capKey,
      duplexBonusApplied: bonusPct,
      priceFullPack,
      priceCalcOnly,
      priceArchiOnly,
    };
  }

  function classifyPlanGamme(plan) {
    if (!plan) return 'standard';
    const explicit = String(plan.gamme || '').toLowerCase();
    if (explicit === 'economique' || explicit === 'standard' || explicit === 'luxe') {
      return explicit;
    }
    const typ = String(plan.typology || '').toLowerCase();
    const price = Number(plan.price || plan.priceFullPack || 0);
    if (typ.includes('eco') || typ.includes('éco') || (price > 0 && price <= 75000)) {
      return 'economique';
    }
    if (price >= 165000 || typ.includes('immeuble') || typ.includes('r+')) {
      return 'luxe';
    }
    return 'standard';
  }

  /* ==================== 13. CALENDRIER PROMOTIONNEL & SOLDES DYNAMIQUES ==================== */
  const DEFAULT_PROMO_EVENTS = [
    {
      id: 'evt-nouvel-an',
      name: 'Nouvel An — Construire cette année',
      category: 'global',
      startMonth: 1,
      startDay: 1,
      endMonth: 1,
      endDay: 10,
      suggestedCode: 'NEUF15',
      suggestedDiscount: 15,
      targetGamme: 'all',
      description: 'Lancement des projets résidentiels de début d’année (particuliers & diaspora).',
    },
    {
      id: 'evt-jeunesse',
      name: 'Fête de la Jeunesse (11 février)',
      category: 'local',
      startMonth: 2,
      startDay: 9,
      endMonth: 2,
      endDay: 12,
      suggestedCode: 'JEUNE15',
      suggestedDiscount: 15,
      targetGamme: 'economique',
      description: 'Temps fort Cameroun : primo-accédants et maisons compactes évolutives.',
    },
    {
      id: 'evt-saint-valentin',
      name: 'Saint-Valentin — Maison de Couple',
      category: 'global',
      startMonth: 2,
      startDay: 13,
      endMonth: 2,
      endDay: 16,
      suggestedCode: 'COUPLE10',
      suggestedDiscount: 10,
      targetGamme: 'standard',
      description: 'Offre spéciale jeunes couples et villas familiales.',
    },
    {
      id: 'evt-travail',
      name: 'Fête du Travail (1er mai)',
      category: 'global',
      startMonth: 4,
      startDay: 29,
      endMonth: 5,
      endDay: 3,
      suggestedCode: 'BATIR12',
      suggestedDiscount: 12,
      targetGamme: 'all',
      description: 'Promotion travailleurs, artisans BTP et coopératives.',
    },
    {
      id: 'evt-fete-nat',
      name: 'Fête Nationale du Cameroun (20 mai)',
      category: 'local',
      startMonth: 5,
      startDay: 18,
      endMonth: 5,
      endDay: 22,
      suggestedCode: 'CAM20',
      suggestedDiscount: 20,
      targetGamme: 'all',
      description: 'Temps fort national : valorisation des matériaux locaux (BTC, bois, pierre).',
    },
    {
      id: 'evt-prime-days',
      name: 'Prime Days SIDI-CAM (Juillet)',
      category: 'global',
      startMonth: 7,
      startDay: 10,
      endMonth: 7,
      endDay: 16,
      suggestedCode: 'PRIME15',
      suggestedDiscount: 15,
      targetGamme: 'economique',
      description: 'Opération estivale diaspora & préparation des chantiers de retour au pays.',
    },
    {
      id: 'evt-rentree',
      name: 'Rentrée & Projets Familiaux (Septembre)',
      category: 'global',
      startMonth: 9,
      startDay: 1,
      endMonth: 9,
      endDay: 12,
      suggestedCode: 'RENTREE10',
      suggestedDiscount: 10,
      targetGamme: 'standard',
      description: 'Reprise des démarches de permis de construire avant la saison sèche.',
    },
    {
      id: 'evt-saison-seche',
      name: 'Ouverture Saison Sèche — Chantiers',
      category: 'local',
      startMonth: 11,
      startDay: 5,
      endMonth: 11,
      endDay: 18,
      suggestedCode: 'CHANTIER12',
      suggestedDiscount: 12,
      targetGamme: 'all',
      description: 'Fenêtre climatique optimale en Afrique Centrale pour fondations et gros œuvre.',
    },
    {
      id: 'evt-black-friday',
      name: 'Black Friday & Cyber Monday',
      category: 'global',
      startMonth: 11,
      startDay: 24,
      endMonth: 11,
      endDay: 30,
      suggestedCode: 'BF20',
      suggestedDiscount: 20,
      targetGamme: 'all',
      description: 'Plus forte campagne promotionnelle annuelle sur tout le catalogue.',
    },
    {
      id: 'evt-noel',
      name: 'Fêtes de Fin d’Année / Noël',
      category: 'global',
      startMonth: 12,
      startDay: 18,
      endMonth: 12,
      endDay: 31,
      suggestedCode: 'NOEL15',
      suggestedDiscount: 15,
      targetGamme: 'all',
      description: 'Cadeau de fin d’année : dossiers prêts à bâtir pour la famille et la diaspora.',
    },
  ];

  function toDayDate(year, month, day) {
    return new Date(year, Math.max(0, (Number(month) || 1) - 1), Number(day) || 1, 12, 0, 0, 0);
  }

  function evaluatePromoCalendarStatus(events, nowInput) {
    const now = nowInput ? new Date(nowInput) : new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
    const year = today.getFullYear();

    return (Array.isArray(events) ? events : DEFAULT_PROMO_EVENTS)
      .filter((ev) => ev && ev.enabled !== false)
      .map((ev) => {
        let start = toDayDate(year, ev.startMonth, ev.startDay);
        let end = toDayDate(year, ev.endMonth, ev.endDay);
        if (end < today) {
          start = toDayDate(year + 1, ev.startMonth, ev.startDay);
          end = toDayDate(year + 1, ev.endMonth, ev.endDay);
        }
        const diffDays = Math.round((start.getTime() - today.getTime()) / (24 * 3600 * 1000));
        let alertStatus = 'upcoming';
        if (today >= start && today <= end) {
          alertStatus = 'active_now';
        } else if (diffDays > 0 && diffDays <= 14) {
          alertStatus = 'prepare';
        }
        const pad = (n) => String(n).padStart(2, '0');
        return Object.assign({}, ev, {
          alertStatus,
          daysUntilStart: diffDays,
          nextStartIso: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
          nextEndIso: `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`,
        });
      })
      .sort((a, b) => a.daysUntilStart - b.daysUntilStart);
  }

  function isPromotionCurrentlyValid(promo, nowInput) {
    if (!promo || !promo.actif) return false;
    const pct = Number(promo.pourcentage_remise ?? promo.discountPercent ?? 0);
    if (pct <= 0 || pct >= 90) return false;
    const now = nowInput ? new Date(nowInput) : new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const todayIso = `${yyyy}-${mm}-${dd}`;
    if (promo.date_debut && todayIso < promo.date_debut) return false;
    if (promo.date_fin && todayIso > promo.date_fin) return false;
    return true;
  }

  function applyActivePromotion(basePrice, plan, activePromos, nowInput) {
    const orig = Math.round(Number(basePrice) || 0);
    if (!orig || !Array.isArray(activePromos) || activePromos.length === 0) {
      return { finalPrice: orig, originalPrice: orig, discountPercent: 0, promo: null };
    }
    const planGamme = classifyPlanGamme(plan);
    let bestPromo = null;
    let bestDiscount = 0;

    for (const p of activePromos) {
      if (!isPromotionCurrentlyValid(p, nowInput)) continue;
      const target = String(p.gamme_cible || 'all').toLowerCase();
      if (target !== 'all' && target !== planGamme) continue;
      const pct = Number(p.pourcentage_remise) || 0;
      if (pct > bestDiscount) {
        bestDiscount = pct;
        bestPromo = p;
      }
    }

    if (!bestPromo || bestDiscount <= 0) {
      return { finalPrice: orig, originalPrice: orig, discountPercent: 0, promo: null };
    }

    const discounted = Math.max(1000, Math.round((orig * (1 - bestDiscount / 100)) / 500) * 500);
    return {
      finalPrice: discounted,
      originalPrice: orig,
      discountPercent: bestDiscount,
      promo: bestPromo,
    };
  }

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
    GAMME_LABELS,
    MATRIX_CAPACITIES,
    DEFAULT_PRICING_MATRIX,
    resolveCapacityKey,
    computeMatrixPrice,
    classifyPlanGamme,
    DEFAULT_PROMO_EVENTS,
    evaluatePromoCalendarStatus,
    isPromotionCurrentlyValid,
    applyActivePromotion,
  };
});
