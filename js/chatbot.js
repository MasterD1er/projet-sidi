/**
 * SIDI-CAM — Assistant Commercial & Guidage (Chatbot)
 * Guide l'utilisateur vers le bon plan, compare les 3 formules, estime le budget chantier
 * en FCFA + USD, ajoute au panier en 1 clic et capture des leads vers /api/leads + WhatsApp.
 * Zéro dépendance externe — connecté aux sources uniques src/config/pricing.js & API publique.
 * Master Design SARL — Yaoundé, Cameroun ("Design your future")
 */
(function (global) {
  'use strict';

  const pricing = global.SIDICAM_PRICING;
  if (!pricing) return;

  const {
    MODULE_NAMES,
    CHATBOT_CONFIG,
    DOSSIER_FORMULAS,
    FLEXPLAN_OPTIONS,
    PRO_B2B_TIERS,
    PAYMENT_CHANNELS,
    CATALOG_FILTER_BOUNDS,
    DEFAULT_PRICING,
    RECEIPT_LEGAL,
    computeFormulaPrice,
    computeSimulatorConfig,
    renderDualPriceHtml,
    formatDualPriceText,
  } = pricing;

  const STORAGE_KEY = 'sidicam_chat_history_v1';
  const TEASER_DISMISSED_KEY = 'sidicam_chat_teaser_dismissed';

  let isOpen = false;
  let messages = [];
  let livePlans = [];
  let livePricing = DEFAULT_PRICING;
  let liveSimConfig = computeSimulatorConfig(DEFAULT_PRICING);
  let bootstrapLoaded = false;
  let wizardState = null; // { step: 'typology'|'bedrooms'|'material', typology, bedrooms, material }

  function getLang() {
    if (global.SIDICAM && global.SIDICAM.i18n && typeof global.SIDICAM.i18n.getLang === 'function') {
      return global.SIDICAM.i18n.getLang();
    }
    return 'fr';
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function getCurrentPageKind() {
    const p = (global.location.pathname || '').toLowerCase();
    if (p.includes('plan.html')) return 'plan';
    if (p.includes('payment')) return 'payment';
    if (p.includes('verif')) return 'verify';
    return 'home';
  }

  function getCurrentPlanId() {
    if (getCurrentPageKind() !== 'plan') return '';
    return new URLSearchParams(global.location.search).get('id') || '';
  }

  function getPlansPool() {
    if (livePlans.length > 0) return livePlans;
    if (global.SIDICAM && global.SIDICAM.data && Array.isArray(global.SIDICAM.data.PLANS) && global.SIDICAM.data.PLANS.length > 0) {
      return global.SIDICAM.data.PLANS;
    }
    if (global.SIDICAM_PLANS_DATA && typeof global.SIDICAM_PLANS_DATA.getPublishedSeedFrontPlans === 'function') {
      return global.SIDICAM_PLANS_DATA.getPublishedSeedFrontPlans();
    }
    return [];
  }

  function getCurrentPlanObj() {
    const id = getCurrentPlanId();
    if (!id) return null;
    const pool = getPlansPool();
    return pool.find((p) => String(p.id).toLowerCase() === id.toLowerCase()) || null;
  }

  function buildWhatsAppUrl(customText) {
    const plan = getCurrentPlanObj();
    const fallbackText = plan
      ? `Bonjour Master Design (${MODULE_NAMES.platform}), je souhaite être accompagné pour le modèle ${plan.title.fr} (${plan.id}).`
      : `Bonjour Master Design (${MODULE_NAMES.platform}), j'ai besoin de conseils pour choisir mon plan de construction.`;
    const msg = customText || fallbackText;
    return `https://wa.me/${encodeURIComponent(CHATBOT_CONFIG.whatsappNumber)}?text=${encodeURIComponent(msg)}`;
  }

  async function ensureBootstrapData() {
    if (bootstrapLoaded) return;
    bootstrapLoaded = true;
    try {
      const res = await fetch('/api/public/bootstrap', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.plans) && data.plans.length > 0) {
        livePlans = data.plans;
      }
      if (data.pricing) {
        livePricing = data.pricing;
      }
      if (data.simulatorConfig) {
        liveSimConfig = data.simulatorConfig;
      }
      updateContextBar();
    } catch (_) {
      // Fallback to static plansData
    }
  }

  function saveHistory() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-24)));
    } catch (_) {}
  }

  function loadHistory() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function scoreAndFilterPlans(criteria) {
    const pool = getPlansPool();
    if (pool.length === 0) return [];
    const c = criteria || {};

    const scored = pool.map((plan) => {
      let score = 10;
      if (c.typology && c.typology !== 'all') {
        if (plan.typology === c.typology) score += 40;
        else score -= 18;
      }
      if (c.minBedrooms) {
        if (plan.bedrooms >= c.minBedrooms) {
          score += 25 - Math.min(10, Math.abs(plan.bedrooms - c.minBedrooms) * 3);
        } else {
          score -= 20;
        }
      }
      if (c.material && c.material !== 'all') {
        const mats = Array.isArray(plan.materials) ? plan.materials : [];
        const dom = normalizeText(plan.dominantMaterial && plan.dominantMaterial.fr);
        if (mats.includes(c.material) || dom.includes(c.material.replace('-', ' '))) {
          score += 24;
        } else {
          score -= 8;
        }
      }
      if (c.targetSurface) {
        const diff = Math.abs((Number(plan.surface) || 100) - c.targetSurface);
        score += Math.max(0, 28 - diff * 0.25);
      }
      if (c.maxBudget && Number(plan.price) > 0) {
        if (plan.price <= c.maxBudget) score += 20;
        else score -= 15;
      }
      return { plan, score };
    });

    scored.sort((a, b) => b.score - a.score || (a.plan.popularRank || 99) - (b.plan.popularRank || 99));
    return scored.slice(0, 3).map((x) => x.plan);
  }

  function pushMessage(msg) {
    messages.push(Object.assign({ id: 'm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) }, msg));
    saveHistory();
    renderMessages();
  }

  function buildWelcomeMessage() {
    const isEn = getLang() === 'en';
    const currentPlan = getCurrentPlanObj();
    const pageKind = getCurrentPageKind();

    if (currentPlan) {
      const title = (currentPlan.title && currentPlan.title[getLang()]) || currentPlan.id;
      return {
        sender: 'bot',
        html: isEn
          ? `<p>Hello! You are viewing <strong>${esc(title)} (${esc(currentPlan.id)})</strong> — ${esc(currentPlan.surface)} m², ${esc(currentPlan.bedrooms)} bedrooms, starting at ${renderDualPriceHtml(currentPlan.price, { variant: 'compact' })}.</p><p>How can I help you finalize your dossier today?</p>`
          : `<p>Bonjour ! Vous consultez le modèle <strong>${esc(title)} (${esc(currentPlan.id)})</strong> — ${esc(currentPlan.surface)} m², ${esc(currentPlan.bedrooms)} ch., dossier complet à ${renderDualPriceHtml(currentPlan.price, { variant: 'compact' })}.</p><p>Comment puis-je vous aider à avancer sur votre projet ?</p>`,
        chips: isEn
          ? [
              { label: 'Compare the 3 formulas', action: 'formulas', primary: true },
              { label: 'Estimate construction cost', action: 'budget_current' },
              { label: `Customize with ${MODULE_NAMES.flexPlan}`, action: 'flexplan' },
              { label: 'Permit & ONIGC/ONAC visas', action: 'permits' },
              { label: 'Talk to an engineer', action: 'lead' },
            ]
          : [
              { label: 'Comparer les 3 formules', action: 'formulas', primary: true },
              { label: 'Estimer le budget chantier', action: 'budget_current' },
              { label: `Adapter avec ${MODULE_NAMES.flexPlan}`, action: 'flexplan' },
              { label: 'Permis & visas ONIGC/ONAC', action: 'permits' },
              { label: 'Parler à un ingénieur', action: 'lead' },
            ],
      };
    }

    if (pageKind === 'payment') {
      return {
        sender: 'bot',
        html: `<p>Bonjour ! Je suis votre <strong>${esc(CHATBOT_CONFIG.assistantName)}</strong>.</p><p>Besoin d'aide pour finaliser votre paiement FCFA (MTN MoMo, Orange Money, Visa/Diaspora) ou télécharger votre reçu certifié ?</p>`,
        chips: [
          { label: 'Moyens de paiement & Diaspora', action: 'payment', primary: true },
          { label: 'Délais & livraison des fichiers', action: 'delivery' },
          { label: 'Vérifier un reçu / QR Mairie', action: 'permits' },
          { label: 'Contacter un ingénieur', action: 'lead' },
        ],
      };
    }

    if (pageKind === 'verify') {
      return {
        sender: 'bot',
        html: `<p>Bienvenue sur le <strong>${esc(MODULE_NAMES.municipalityVerifier)}</strong> (${esc(MODULE_NAMES.platform)}).</p><p>Je peux vous guider pour authentifier un dossier technique, vérifier un reçu officiel ou choisir un modèle certifié.</p>`,
        chips: [
          { label: 'Comment vérifier un dossier ?', action: 'permits', primary: true },
          { label: 'Trouver un plan certifié', action: 'wizard_start' },
          { label: 'Offre Collectivités & Mairies', action: 'b2b' },
          { label: 'Contacter Master Design', action: 'lead' },
        ],
      };
    }

    return {
      sender: 'bot',
      html: isEn
        ? `<p>Welcome to <strong>${esc(MODULE_NAMES.platform)}</strong> by <strong>${esc(CHATBOT_CONFIG.companyName)}</strong>!</p><p>I can recommend the right bioclimatic plan for your plot in 30 seconds, estimate your build budget in FCFA/USD, or connect you with an engineer.</p>`
        : `<p>Bienvenue sur <strong>${esc(MODULE_NAMES.platform)}</strong> — <strong>${esc(CHATBOT_CONFIG.companyName)}</strong> !</p><p>En 30 secondes, je vous aide à trouver le plan bioclimatique adapté à votre terrain, estimer votre budget chantier ou commander votre dossier prêt à bâtir.</p>`,
      chips: isEn
        ? [
            { label: 'Find my ideal plan (3 steps)', action: 'wizard_start', primary: true },
            { label: 'Estimate construction budget', action: 'budget_prompt' },
            { label: `3 Dossier Formulas & ${MODULE_NAMES.flexPlan}`, action: 'formulas' },
            { label: 'Building permit & QR visas', action: 'permits' },
            { label: 'Mobile Money / Diaspora payment', action: 'payment' },
            { label: 'Talk to an engineer', action: 'lead' },
          ]
        : [
            { label: 'Trouver mon plan idéal (3 clics)', action: 'wizard_start', primary: true },
            { label: 'Estimer mon budget chantier', action: 'budget_prompt' },
            { label: `3 Formules & ${MODULE_NAMES.flexPlan}`, action: 'formulas' },
            { label: 'Permis de bâtir & Visas QR', action: 'permits' },
            { label: 'Paiement MoMo / Diaspora', action: 'payment' },
            { label: 'Parler à un ingénieur', action: 'lead' },
          ],
    };
  }

  /* ==================== ACTION & CONVERSION FLOWS ==================== */

  function startPlanWizard() {
    const isEn = getLang() === 'en';
    wizardState = { step: 'typology', typology: 'all', minBedrooms: 0, material: 'all' };
    pushMessage({
      sender: 'bot',
      html: isEn
        ? `<p><strong>Step 1/3 — Building type</strong></p><p>What kind of project are you planning to build?</p>`
        : `<p><strong>Étape 1/3 — Type de bâtiment</strong></p><p>Quel type de projet souhaitez-vous construire ?</p>`,
      chips: isEn
        ? [
            { label: 'Single-story villa', action: 'wiz_typ:plain-pied' },
            { label: 'Duplex / G+1', action: 'wiz_typ:duplex' },
            { label: 'Rental building G+1 to G+3', action: 'wiz_typ:immeuble' },
            { label: 'Affordable Eco-Home', action: 'wiz_typ:economique' },
            { label: 'Show all types', action: 'wiz_typ:all' },
          ]
        : [
            { label: 'Villa Plain-pied', action: 'wiz_typ:plain-pied' },
            { label: 'Duplex / R+1', action: 'wiz_typ:duplex' },
            { label: 'Immeuble locatif R+1 à R+3', action: 'wiz_typ:immeuble' },
            { label: 'Habitat économique', action: 'wiz_typ:economique' },
            { label: 'Tous types', action: 'wiz_typ:all' },
          ],
    });
  }

  function advanceWizardTypology(typology) {
    const isEn = getLang() === 'en';
    wizardState = Object.assign({}, wizardState || {}, { step: 'bedrooms', typology });
    pushMessage({
      sender: 'bot',
      html: isEn
        ? `<p><strong>Step 2/3 — Number of bedrooms</strong></p><p>How many bedrooms do you need?</p>`
        : `<p><strong>Étape 2/3 — Nombre de chambres</strong></p><p>De combien de chambres avez-vous besoin ?</p>`,
      chips: isEn
        ? [
            { label: '2 bedrooms', action: 'wiz_bed:2' },
            { label: '3 bedrooms', action: 'wiz_bed:3' },
            { label: '4+ bedrooms', action: 'wiz_bed:4' },
            { label: 'Any capacity', action: 'wiz_bed:0' },
          ]
        : [
            { label: '2 chambres', action: 'wiz_bed:2' },
            { label: '3 chambres', action: 'wiz_bed:3' },
            { label: '4 chambres et +', action: 'wiz_bed:4' },
            { label: 'Peu importe', action: 'wiz_bed:0' },
          ],
    });
  }

  function advanceWizardBedrooms(minBedrooms) {
    const isEn = getLang() === 'en';
    wizardState = Object.assign({}, wizardState || {}, { step: 'material', minBedrooms: Number(minBedrooms) || 0 });
    pushMessage({
      sender: 'bot',
      html: isEn
        ? `<p><strong>Step 3/3 — Preferred constructive system</strong></p><p>Which building material do you prefer?</p>`
        : `<p><strong>Étape 3/3 — Système constructif préféré</strong></p><p>Quel matériau privilégiez-vous pour votre chantier ?</p>`,
      chips: isEn
        ? [
            { label: 'CEB / Bioclimatic (BTC)', action: 'wiz_mat:btc' },
            { label: 'Concrete blocks / RC', action: 'wiz_mat:parpaing' },
            { label: 'Local timber & bamboo', action: 'wiz_mat:bois-bambou' },
            { label: 'Best match (any material)', action: 'wiz_mat:all' },
          ]
        : [
            { label: 'BTC / Bioclimatique', action: 'wiz_mat:btc' },
            { label: 'Parpaing / Béton armé', action: 'wiz_mat:parpaing' },
            { label: 'Bois local & Bambou', action: 'wiz_mat:bois-bambou' },
            { label: 'Meilleure sélection (tous)', action: 'wiz_mat:all' },
          ],
    });
  }

  function completePlanWizard(material) {
    const isEn = getLang() === 'en';
    const criteria = Object.assign({}, wizardState || {}, { material });
    wizardState = null;
    const matches = scoreAndFilterPlans(criteria);

    if (matches.length === 0) {
      pushMessage({
        sender: 'bot',
        html: `<p>Aucun modèle exact n'a été trouvé pour ces critères, mais nos ingénieurs peuvent adapter n'importe quel plan avec <strong>${esc(MODULE_NAMES.flexPlan)}</strong> en ${esc(CHATBOT_CONFIG.deliveryDelay)}.</p>`,
        chips: [
          { label: 'Voir le catalogue complet', action: 'goto_catalog' },
          { label: 'Demander une adaptation sur mesure', action: 'lead', primary: true },
        ],
      });
      return;
    }

    pushMessage({
      sender: 'bot',
      html: isEn
        ? `<p>Here are the <strong>top ${matches.length} certified ${esc(MODULE_NAMES.platform)} plans</strong> matching your project. Each dossier is ready for building permit submission and can be customized via <strong>${esc(MODULE_NAMES.flexPlan)}</strong>:</p>`
        : `<p>Voici les <strong>${matches.length} modèles certifiés ${esc(MODULE_NAMES.platform)}</strong> les plus adaptés à votre besoin. Vous pouvez consulter chaque fiche ou commander directement :</p>`,
      plans: matches.map((p) => p.id),
      chips: isEn
        ? [
            { label: 'Compare the 3 formulas', action: 'formulas' },
            { label: 'Estimate construction cost', action: 'budget_prompt' },
            { label: 'Talk to an engineer', action: 'lead' },
          ]
        : [
            { label: 'Comparer les 3 formules', action: 'formulas' },
            { label: 'Estimer le coût chantier', action: 'budget_prompt' },
            { label: 'Être rappelé par un ingénieur', action: 'lead' },
          ],
    });
  }

  function replyFormulas() {
    const isEn = getLang() === 'en';
    const lang = getLang();
    const currentPlan = getCurrentPlanObj();

    let listHtml = '';
    if (currentPlan) {
      const pTitle = (currentPlan.title && currentPlan.title[lang]) || currentPlan.id;
      const proxyProj = {
        priceFullPack: currentPlan.price,
        priceArchiOnly: currentPlan.priceArchiOnly || 0,
        priceCalcOnly: currentPlan.priceCalcOnly || 0,
      };
      listHtml =
        `<p>${isEn ? `For <strong>${esc(pTitle)}</strong>, choose from 3 transparent formulas:` : `Pour le modèle <strong>${esc(pTitle)}</strong>, vous avez le choix entre 3 formules claires :`}</p><ul class="sidi-msg-list">` +
        DOSSIER_FORMULAS.map((f) => {
          const t = f[lang] || f.fr;
          const p = computeFormulaPrice(proxyProj, f.id);
          return `<li><strong>${esc(t.title)}</strong> : ${renderDualPriceHtml(p, { variant: 'compact' })}<br/><span style="font-size:0.75rem;color:#6e695e;">${esc(t.desc)}</span></li>`;
        }).join('') +
        `</ul>`;
    } else {
      const startPrice = CATALOG_FILTER_BOUNDS.startingPlanPrice;
      listHtml =
        `<p>${isEn ? `Every ${esc(MODULE_NAMES.platform)} model is available in <strong>3 dossier formulas</strong> (starting from ${formatDualPriceText(startPrice)}):` : `Chaque modèle ${esc(MODULE_NAMES.platform)} est disponible selon <strong>3 formules de dossier</strong> (à partir de ${formatDualPriceText(startPrice)}) :`}</p><ul class="sidi-msg-list">` +
        DOSSIER_FORMULAS.map((f) => {
          const t = f[lang] || f.fr;
          return `<li><strong>${esc(t.title)}</strong> — <span style="font-size:0.76rem;color:#6e695e;">${esc(t.desc)}</span></li>`;
        }).join('') +
        `</ul>`;
    }

    pushMessage({
      sender: 'bot',
      html:
        listHtml +
        `<p style="font-size:0.77rem;color:#6e695e;">${isEn ? `Tip: the Full Pack gives the best value and includes ${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} compliance.` : `Conseil : le <strong>Dossier Complet Prêt à Bâtir</strong> offre le meilleur rapport qualité/prix pour déposer votre permis de bâtir sans délai.`}</p>`,
      chips: currentPlan
        ? [
            { label: 'Ajouter le Dossier Complet au panier', action: `add_cart:${currentPlan.id}`, primary: true },
            { label: `Options ${MODULE_NAMES.flexPlan}`, action: 'flexplan' },
            { label: 'Paiement MoMo / Diaspora', action: 'payment' },
          ]
        : [
            { label: 'Trouver mon plan idéal', action: 'wizard_start', primary: true },
            { label: `Options ${MODULE_NAMES.flexPlan}`, action: 'flexplan' },
            { label: 'Paiement MoMo / Diaspora', action: 'payment' },
          ],
    });
  }

  function replyFlexPlan() {
    const lang = getLang();
    const isEn = lang === 'en';
    const itemsHtml = FLEXPLAN_OPTIONS.map((opt) => {
      const t = opt[lang] || opt.fr;
      return `<li><strong>${esc(t.name)}</strong> (${renderDualPriceHtml(opt.price, { prefix: '+', variant: 'compact' })}) — <span style="font-size:0.75rem;color:#6e695e;">${esc(t.desc)}</span></li>`;
    }).join('');

    pushMessage({
      sender: 'bot',
      html: `<p>Avec <strong>${esc(MODULE_NAMES.flexPlan)}</strong>, les ingénieurs et architectes de <strong>${esc(CHATBOT_CONFIG.companyName)}</strong> adaptent le modèle choisi à votre terrain en <strong>${esc(CHATBOT_CONFIG.deliveryDelay)}</strong> :</p><ul class="sidi-msg-list">${itemsHtml}</ul>`,
      chips: [
        { label: 'Trouver un plan à adapter', action: 'wizard_start', primary: true },
        { label: 'Comparer les 3 formules', action: 'formulas' },
        { label: 'Décrire mon terrain à un ingénieur', action: 'lead' },
      ],
    });
  }

  function replyBudgetPrompt() {
    const isEn = getLang() === 'en';
    pushMessage({
      sender: 'bot',
      html: isEn
        ? `<p>Let's estimate your real construction budget in Cameroon (FCFA + USD). Pick an approximate living area, or type e.g. <em>"160 m2 duplex Douala"</em>:</p>`
        : `<p>Estimons le coût réel de construction au Cameroun (en <strong>FCFA</strong> + équivalent <strong>USD</strong>). Choisissez une surface indicative ou tapez par exemple <em>« 150 m2 duplex Douala »</em> :</p>`,
      chips: [
        { label: '80 – 110 m² (Plain-pied BTC)', action: 'calc_budget:100:plain-pied:btc:metropole' },
        { label: '120 – 150 m² (Villa 3-4 ch.)', action: 'calc_budget:130:plain-pied:btc:metropole' },
        { label: '180 – 230 m² (Duplex R+1)', action: 'calc_budget:210:r1:parpaing:metropole' },
        { label: '300+ m² (Immeuble R+2 locatif)', action: 'calc_budget:340:r2r3:parpaing:metropole' },
      ],
    });
  }

  function replyBudgetCalculation(surface, typeKey, sysKey, locKey) {
    const cfg = liveSimConfig || computeSimulatorConfig(livePricing);
    const surf = Math.max(50, Math.min(600, Number(surface) || 120));
    const tKey = typeKey || 'plain-pied';
    const sKey = sysKey || 'btc';
    const lKey = locKey || 'metropole';

    const baseRate = (cfg.baseRatePerSqm && cfg.baseRatePerSqm[tKey]) || 215000;
    const sysMult = (cfg.systemMultiplier && cfg.systemMultiplier[sKey]) || 1;
    const locMult = (cfg.locationMultiplier && cfg.locationMultiplier[lKey]) || 1;
    const ratePerSqm = Math.round((baseRate * sysMult * locMult) / 100) * 100;
    const total = ratePerSqm * surf;

    const typeLabels = {
      'plain-pied': 'Plain-pied (RDC)',
      r1: 'Duplex / R+1',
      r2r3: 'Immeuble R+2 / R+3',
    };
    const sysLabels = {
      btc: 'BTC & matériaux locaux',
      parpaing: 'Parpaing & béton armé',
      standing: 'Finition standing',
    };

    const matches = scoreAndFilterPlans({
      targetSurface: surf,
      typology: tKey === 'r1' ? 'duplex' : tKey === 'r2r3' ? 'immeuble' : 'all',
    }).slice(0, 2);

    pushMessage({
      sender: 'bot',
      html: `
        <p><strong>Estimation indicative — ${surf} m² · ${esc(typeLabels[tKey] || tKey)} (${esc(sysLabels[sKey] || sKey)}) :</strong></p>
        <p>Budget global estimé : ${renderDualPriceHtml(total, { variant: 'compact' })}<br/>
        Coût moyen au m² : ${renderDualPriceHtml(ratePerSqm, { suffix: '/m²', variant: 'compact' })}</p>
        <p style="font-size:0.76rem;color:#6e695e;">Un dossier <strong>${esc(MODULE_NAMES.platform)}</strong> avec DQE quantitatif et note de calcul évite en moyenne 20 % à 35 % de surcoûts imprévus sur le chantier.</p>
      `,
      plans: matches.map((p) => p.id),
      chips: [
        { label: 'Ouvrir le simulateur détaillé', action: 'goto_simulator' },
        { label: 'Demander un DQE personnalisé', action: 'lead', primary: true },
      ],
    });
  }

  function replyPermitsAndVisas() {
    pushMessage({
      sender: 'bot',
      html: `
        <p>Tous nos dossiers complets sont conçus pour sécuriser votre <strong>permis de bâtir au Cameroun et en zone CEMAC</strong> :</p>
        <ul class="sidi-msg-list">
          <li><strong>${esc(MODULE_NAMES.onigcValidation)}</strong> : notes de calcul structure & ferraillage (Eurocodes 2, 5 & 8, Normes CEMAC).</li>
          <li><strong>${esc(MODULE_NAMES.onacValidation)}</strong> : conformité architecturale et conception bioclimatique.</li>
          <li><strong>${esc(MODULE_NAMES.municipalityVerifier)}</strong> : chaque dossier dispose d'un <strong>QR Code ISO authentifiable</strong> au guichet de la mairie.</li>
        </ul>
      `,
      actionLinks: [
        { label: `Tester le ${MODULE_NAMES.municipalityVerifier} ↗`, href: 'verify.html', external: true },
      ],
      chips: [
        { label: 'Trouver un plan certifié', action: 'wizard_start', primary: true },
        { label: 'Paiement & reçu officiel', action: 'payment' },
      ],
    });
  }

  function replyPaymentAndDelivery() {
    const chanList = PAYMENT_CHANNELS.map(
      (ch) => `<li><strong>${esc(ch.label)}</strong> — <span style="font-size:0.75rem;color:#6e695e;">${esc(ch.hint)}</span></li>`
    ).join('');

    pushMessage({
      sender: 'bot',
      html: `
        <p>Le règlement s'effectue en <strong>FCFA (XAF)</strong> (avec équivalent <strong>USD</strong> affiché pour la Diaspora) via 4 canaux sécurisés :</p>
        <ul class="sidi-msg-list">${chanList}</ul>
        <p style="font-size:0.76rem;color:#6e695e;">Dès confirmation, vous recevez votre <strong>reçu numérique certifié HMAC-SHA256</strong> (NIU : ${esc(RECEIPT_LEGAL.niu)}, ${esc(RECEIPT_LEGAL.taxRegime)}) avec QR Code de vérification et accès sécurisé à vos livrables (immédiat pour les dossiers standards, ${esc(CHATBOT_CONFIG.deliveryDelay)} pour les adaptations ${esc(MODULE_NAMES.flexPlan)}).</p>
      `,
      chips: [
        { label: 'Trouver mon plan & commander', action: 'wizard_start', primary: true },
        { label: 'Comparer les 3 formules', action: 'formulas' },
        { label: 'Besoin d’aide pour payer', action: 'lead' },
      ],
    });
  }

  function replyB2B() {
    const tiersHtml = PRO_B2B_TIERS.map((tier) => {
      const names = {
        artisan: 'Pack Artisan & Chantier',
        promoteur: 'Pack Promoteur & Immobilier',
        collectivites: 'Partenariat Collectivités & Mairies',
      };
      const priceText = tier.monthlyPrice
        ? renderDualPriceHtml(tier.monthlyPrice, { suffix: '/mois', variant: 'compact' })
        : '<strong>Sur devis dédié</strong>';
      return `<li><strong>${esc(names[tier.id] || tier.id)}</strong> : ${priceText}</li>`;
    }).join('');

    pushMessage({
      sender: 'bot',
      html: `
        <p><strong>${esc(CHATBOT_CONFIG.companyName)}</strong> accompagne les promoteurs, PME BTP et communes avec des formules dédiées :</p>
        <ul class="sidi-msg-list">${tiersHtml}</ul>
        <p style="font-size:0.76rem;color:#6e695e;">Inclut accès privilégié, remises sur les packs, support ingénieur prioritaire et déploiement du <strong>${esc(MODULE_NAMES.municipalityVerifier)}</strong>.</p>
      `,
      chips: [
        { label: 'Demander une démo / devis B2B', action: 'lead', primary: true },
        { label: 'Voir l’Offre Pro sur la page', action: 'goto_b2b' },
      ],
    });
  }

  function replyLeadCapture() {
    const waUrl = buildWhatsAppUrl();
    pushMessage({
      sender: 'bot',
      html: `<p>Un ingénieur <strong>${esc(CHATBOT_CONFIG.companyName)}</strong> peut vous rappeler rapidement pour valider la compatibilité de votre terrain ou finaliser votre dossier.</p><p style="font-size:0.76rem;color:#6e695e;">Laissez vos coordonnées ci-dessous ou discutez directement sur WhatsApp (<strong>${esc(CHATBOT_CONFIG.whatsappDisplay)}</strong>) :</p>`,
      leadForm: true,
      actionLinks: [
        { label: `WhatsApp Direct (${CHATBOT_CONFIG.whatsappDisplay}) ↗`, href: waUrl, external: true },
      ],
    });
  }

  function handleAction(action, label) {
    if (label) {
      pushMessage({ sender: 'user', text: label });
    }

    if (action === 'wizard_start') return startPlanWizard();
    if (action.startsWith('wiz_typ:')) return advanceWizardTypology(action.slice('wiz_typ:'.length));
    if (action.startsWith('wiz_bed:')) return advanceWizardBedrooms(action.slice('wiz_bed:'.length));
    if (action.startsWith('wiz_mat:')) return completePlanWizard(action.slice('wiz_mat:'.length));

    if (action === 'formulas') return replyFormulas();
    if (action === 'flexplan') return replyFlexPlan();
    if (action === 'budget_prompt') return replyBudgetPrompt();
    if (action === 'budget_current') {
      const cur = getCurrentPlanObj();
      if (cur) {
        const typ = String(cur.typology || '').toLowerCase();
        const tKey = typ.includes('immeuble') || typ.includes('r+') ? 'r2r3' : typ.includes('duplex') ? 'r1' : 'plain-pied';
        const sys = normalizeText(cur.dominantMaterial && cur.dominantMaterial.fr);
        const sKey = sys.includes('btc') || sys.includes('bois') ? 'btc' : 'parpaing';
        return replyBudgetCalculation(cur.surface, tKey, sKey, 'metropole');
      }
      return replyBudgetPrompt();
    }
    if (action.startsWith('calc_budget:')) {
      const [, surf, tKey, sKey, lKey] = action.split(':');
      return replyBudgetCalculation(Number(surf), tKey, sKey, lKey);
    }
    if (action === 'permits') return replyPermitsAndVisas();
    if (action === 'payment' || action === 'delivery') return replyPaymentAndDelivery();
    if (action === 'b2b') return replyB2B();
    if (action === 'lead') return replyLeadCapture();

    if (action.startsWith('add_cart:')) {
      const planId = action.slice('add_cart:'.length);
      return addPlanToCartFromChat(planId);
    }

    if (action === 'goto_catalog') {
      if (getCurrentPageKind() === 'home') {
        const el = document.getElementById('catalogue');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
        closeChat();
      } else {
        global.location.href = 'index.html#catalogue';
      }
      return;
    }

    if (action === 'goto_simulator') {
      if (getCurrentPageKind() === 'home') {
        const el = document.getElementById('simulateur');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
        closeChat();
      } else {
        global.location.href = 'index.html#simulateur';
      }
      return;
    }

    if (action === 'goto_b2b') {
      if (getCurrentPageKind() === 'home') {
        const el = document.getElementById('pro-b2b');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
        closeChat();
      } else {
        global.location.href = 'index.html#pro-b2b';
      }
      return;
    }
  }

  function addPlanToCartFromChat(planId) {
    const plan = getPlansPool().find((p) => p.id === planId);
    if (!plan) return;

    if (global.SIDICAM && global.SIDICAM.cart && typeof global.SIDICAM.cart.addItem === 'function') {
      const fullFormula = DOSSIER_FORMULAS[0];
      const lang = getLang();
      global.SIDICAM.cart.addItem({
        planId: plan.id,
        packType: 'full',
        packLabel: (fullFormula[lang] || fullFormula.fr).title,
        basePrice: plan.price,
        flexOptions: [],
        notes: '',
        totalPrice: plan.price,
      });
      pushMessage({
        sender: 'bot',
        html: `<p>✓ <strong>${esc(plan.title.fr)} (${esc(plan.id)})</strong> a été ajouté à votre panier (${renderDualPriceHtml(plan.price, { variant: 'compact' })}).</p><p style="font-size:0.76rem;color:#6e695e;">Vous pouvez finaliser votre paiement FCFA directement depuis le panier.</p>`,
        chips: [
          { label: 'Ouvrir mon panier & payer', action: 'open_cart', primary: true },
          { label: 'Voir d’autres modèles', action: 'wizard_start' },
        ],
      });
      if (typeof global.SIDICAM.cart.openDrawer === 'function') {
        closeChat();
        global.SIDICAM.cart.openDrawer();
      }
    } else {
      global.location.href = `plan.html?id=${encodeURIComponent(plan.id)}`;
    }
  }

  /* ==================== NATURAL LANGUAGE INTENT ENGINE ==================== */
  function handleFreeText(rawInput) {
    const text = String(rawInput || '').trim();
    if (!text) return;

    pushMessage({ sender: 'user', text });
    const q = normalizeText(text);

    // 1. Check explicit surface / budget calculation intent
    const surfaceMatch = q.match(/(\d{2,3})\s*(?:m2|m²|metres?|sqm)/);
    const bedMatch = q.match(/(\d)\s*(?:ch|chambre|chambres|bed|bedroom|bedrooms|piece|pieces)/);
    const hasDuplex = /\b(duplex|r\+1|etage|etages)\b/.test(q);
    const hasImmeuble = /\b(immeuble|locatif|appartement|r\+2|r\+3|studio)\b/.test(q);
    const hasPlainPied = /\b(plain[\s-]?pied|rdc|villa simple|un niveau)\b/.test(q);
    const hasEco = /\b(economique|petit budget|abordable|pas cher|social|compact)\b/.test(q);
    const hasBtc = /\b(btc|terre|bioclimatique|argile|ecolo)\b/.test(q);
    const hasBois = /\b(bois|bambou|timber)\b/.test(q);
    const hasParpaing = /\b(parpaing|beton|agglo|parpin)\b/.test(q);
    const hasBudgetWord = /\b(budget|cout|coute|combien|estimer|estimation|simulateur|construire|chantier)\b/.test(q);

    // If user asks budget + surface
    if (surfaceMatch && hasBudgetWord) {
      const surf = Number(surfaceMatch[1]);
      const tKey = hasImmeuble ? 'r2r3' : hasDuplex ? 'r1' : 'plain-pied';
      const sKey = hasParpaing ? 'parpaing' : 'btc';
      const lKey = /\b(bafoussam|kribi|garoua|ngaoundere|bertoua|ebolowa|dschang|soa|region)\b/.test(q)
        ? 'region'
        : 'metropole';
      return replyBudgetCalculation(surf, tKey, sKey, lKey);
    }

    // If user searches for plans directly by criteria
    if (hasDuplex || hasImmeuble || hasPlainPied || hasEco || bedMatch || surfaceMatch || hasBtc || hasBois) {
      const criteria = {
        typology: hasImmeuble
          ? 'immeuble'
          : hasDuplex
          ? 'duplex'
          : hasEco
          ? 'economique'
          : hasPlainPied
          ? 'plain-pied'
          : 'all',
        minBedrooms: bedMatch ? Number(bedMatch[1]) : 0,
        material: hasBtc ? 'btc' : hasBois ? 'bois-bambou' : hasParpaing ? 'parpaing' : 'all',
        targetSurface: surfaceMatch ? Number(surfaceMatch[1]) : 0,
      };
      const matches = scoreAndFilterPlans(criteria);
      if (matches.length > 0) {
        pushMessage({
          sender: 'bot',
          html: `<p>D'après votre recherche, voici les <strong>${matches.length} modèles ${esc(MODULE_NAMES.platform)}</strong> les plus pertinents :</p>`,
          plans: matches.map((p) => p.id),
          chips: [
            { label: 'Comparer les 3 formules', action: 'formulas' },
            { label: `Adapter avec ${MODULE_NAMES.flexPlan}`, action: 'flexplan' },
            { label: 'Parler à un ingénieur', action: 'lead' },
          ],
        });
        return;
      }
    }

    // 2. FlexPlan / modifications / terrain slope
    if (/\b(flexplan|flex|modif|adapter|adaptation|pente|terrain|facade|3d|redistribution|fondation|sur mesure)\b/.test(q)) {
      return replyFlexPlan();
    }

    // 3. 3 Formulas / Plans archi seuls / Note de calcul / DQE
    if (/\b(formule|archi|architectur|seul|seuls|note de calcul|dqe|devis|complet|dossier|pack|dwg|pdf|tarif|prix)\b/.test(q)) {
      return replyFormulas();
    }

    // 4. Permits / ONIGC / ONAC / Mairie / QR
    if (/\b(permis|mairie|onigc|onac|qr|verif|certificat|authenti|norme|eurocode|cemac|visa|valide)\b/.test(q)) {
      return replyPermitsAndVisas();
    }

    // 5. Payment / MoMo / Orange Money / Diaspora / Delivery / Receipt
    if (/\b(payer|paiement|momo|mtn|orange|visa|mastercard|carte|virement|diaspora|recu|niu|tva|livraison|delai|telecharger|suivi|commande)\b/.test(q)) {
      return replyPaymentAndDelivery();
    }

    // 6. Pro / B2B / Promoteur / Collectivité
    if (/\b(b2b|pro|promoteur|artisan|collectivite|commune|abonnement|partenariat|entreprise)\b/.test(q)) {
      return replyB2B();
    }

    // 7. Budget estimator general
    if (hasBudgetWord) {
      return replyBudgetPrompt();
    }

    // 8. Human / WhatsApp / Contact / Callback
    if (/\b(contact|whatsapp|tel|telephone|appel|rappel|ingenieur|architecte|humain|parler|aide|bonjour|salut|hello|hi)\b/.test(q)) {
      if (/^(bonjour|salut|bonsoir|hello|hi|coucou)\b/.test(q) && q.length < 18) {
        pushMessage(buildWelcomeMessage());
        return;
      }
      return replyLeadCapture();
    }

    // Fallback: helpful guidance + lead capture
    pushMessage({
      sender: 'bot',
      html: `<p>Je veux m'assurer de bien vous orienter ! Vous pouvez choisir une option ci-dessous ou préciser votre projet (ex. <em>« Duplex 4 chambres BTC »</em>, <em>« Budget 140 m² Douala »</em>) :</p>`,
      chips: [
        { label: 'Trouver mon plan idéal (3 clics)', action: 'wizard_start', primary: true },
        { label: 'Estimer mon budget chantier', action: 'budget_prompt' },
        { label: `3 Formules & ${MODULE_NAMES.flexPlan}`, action: 'formulas' },
        { label: 'Parler à un ingénieur Master Design', action: 'lead' },
      ],
    });
  }

  /* ==================== RENDERING & DOM BINDING ==================== */

  function renderPlanMiniCard(planId) {
    const plan = getPlansPool().find((p) => p.id === planId);
    if (!plan) return '';
    const lang = getLang();
    const title = (plan.title && plan.title[lang]) || plan.id;
    const mat = (plan.dominantMaterial && plan.dominantMaterial[lang]) || '';
    const canAddCart = Boolean(global.SIDICAM && global.SIDICAM.cart && typeof global.SIDICAM.cart.addItem === 'function');
    return `
      <div class="sidi-mini-plan">
        <img
          src="${esc(plan.image)}"
          alt="${esc(title)}"
          class="sidi-mini-plan-img"
          style="object-position:${esc(plan.imagePosition || '50% 50%')};"
        />
        <div class="sidi-mini-plan-body">
          <div class="sidi-mini-plan-title" title="${esc(title)}">${esc(title)}</div>
          <div class="sidi-mini-plan-meta">${esc(plan.surface)} m² · ${esc(plan.bedrooms)} ch. · ${esc(mat)}</div>
          <div class="sidi-mini-plan-price">${renderDualPriceHtml(plan.price, { variant: 'compact' })}</div>
          <div class="sidi-mini-plan-actions">
            <a href="plan.html?id=${encodeURIComponent(plan.id)}" class="sidi-mini-btn sidi-mini-btn--view">Voir la fiche →</a>
            ${
              canAddCart
                ? `<button type="button" class="sidi-mini-btn sidi-mini-btn--cart" data-chat-add-cart="${esc(plan.id)}">+ Panier</button>`
                : `<a href="plan.html?id=${encodeURIComponent(plan.id)}" class="sidi-mini-btn sidi-mini-btn--cart">Commander</a>`
            }
          </div>
        </div>
      </div>
    `;
  }

  function renderLeadFormHtml(msgId) {
    const cur = getCurrentPlanObj();
    const defaultNote = cur ? `Intéressé par ${cur.title.fr} (${cur.id})` : '';
    return `
      <form class="sidi-lead-form" data-chat-lead-form="${esc(msgId)}">
        <input type="text" name="name" class="sidi-lead-input" required placeholder="Votre nom complet *" />
        <input type="tel" name="phone" class="sidi-lead-input" required placeholder="Téléphone / WhatsApp * (ex. +237 6...)" />
        <input type="text" name="city" class="sidi-lead-input" placeholder="Ville du chantier (ex. Yaoundé, Douala, Kribi...)" />
        <input type="text" name="message" class="sidi-lead-input" value="${esc(defaultNote)}" placeholder="Votre besoin (type de plan, dimensions du terrain...)" />
        <button type="submit" class="sidi-lead-submit">Demander un rappel ingénieur</button>
      </form>
    `;
  }

  function renderMessages() {
    const listEl = document.getElementById('sidiChatMessages');
    if (!listEl) return;

    listEl.innerHTML = messages
      .map((m, idx) => {
        const isLastBot = m.sender === 'bot' && idx === messages.length - 1;
        const bodyHtml = m.html || `<p>${esc(m.text || '')}</p>`;
        const plansHtml =
          Array.isArray(m.plans) && m.plans.length > 0
            ? `<div class="sidi-chat-plans">${m.plans.map(renderPlanMiniCard).join('')}</div>`
            : '';
        const actionLinksHtml =
          Array.isArray(m.actionLinks) && m.actionLinks.length > 0
            ? `<div class="sidi-action-links">${m.actionLinks
                .map(
                  (lk) =>
                    `<a href="${esc(lk.href)}" ${lk.external ? 'target="_blank" rel="noopener noreferrer"' : ''} class="sidi-action-link">${esc(lk.label)}</a>`
                )
                .join('')}</div>`
            : '';
        const leadFormHtml = m.leadForm && !m.leadSubmitted ? renderLeadFormHtml(m.id) : '';
        const chipsHtml =
          isLastBot && Array.isArray(m.chips) && m.chips.length > 0
            ? `<div class="sidi-chat-chips">${m.chips
                .map(
                  (ch) =>
                    `<button type="button" class="sidi-chip ${ch.primary ? 'sidi-chip--primary' : ''}" data-chat-action="${esc(ch.action)}" data-chat-label="${esc(ch.label)}">${esc(ch.label)}</button>`
                )
                .join('')}</div>`
            : '';

        return `
          <div class="sidi-msg sidi-msg--${m.sender === 'user' ? 'user' : 'bot'}">
            <div class="sidi-msg-bubble">
              ${bodyHtml}
              ${plansHtml}
              ${leadFormHtml}
              ${actionLinksHtml}
            </div>
            ${chipsHtml}
          </div>
        `;
      })
      .join('');

    // Bind dynamic buttons inside messages
    listEl.querySelectorAll('[data-chat-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-chat-action');
        const lbl = btn.getAttribute('data-chat-label');
        if (act === 'open_cart' && global.SIDICAM && global.SIDICAM.cart) {
          closeChat();
          global.SIDICAM.cart.openDrawer();
          return;
        }
        handleAction(act, lbl);
      });
    });

    listEl.querySelectorAll('[data-chat-add-cart]').forEach((btn) => {
      btn.addEventListener('click', () => {
        addPlanToCartFromChat(btn.getAttribute('data-chat-add-cart'));
      });
    });

    listEl.querySelectorAll('[data-chat-lead-form]').forEach((formEl) => {
      formEl.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msgId = formEl.getAttribute('data-chat-lead-form');
        const submitBtn = formEl.querySelector('button[type="submit"]');
        const fd = new FormData(formEl);
        const name = String(fd.get('name') || '').trim();
        const phone = String(fd.get('phone') || '').trim();
        const city = String(fd.get('city') || '').trim() || 'Yaoundé';
        const note = String(fd.get('message') || '').trim();
        if (!name || !phone) return;

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Envoi en cours...';
        }
        try {
          const cur = getCurrentPlanObj();
          const res = await fetch('/api/leads', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tier: `Chatbot ${MODULE_NAMES.platform}`,
              name,
              organization: cur ? `Modèle ${cur.id}` : 'Particulier / Maître d’ouvrage',
              phone,
              city,
              message: note || 'Demande d’accompagnement via le chatbot SIDI-CAM.',
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'Erreur d’envoi');

          const targetMsg = messages.find((x) => x.id === msgId);
          if (targetMsg) targetMsg.leadSubmitted = true;

          const waFollow = buildWhatsAppUrl(
            `Bonjour Master Design, je viens de laisser une demande sur ${MODULE_NAMES.platform} (${name}, ${city}, ${phone}). ${note}`
          );
          pushMessage({
            sender: 'bot',
            html: `<p>✓ Merci <strong>${esc(name)}</strong> ! Votre demande (<strong>${esc((data.lead && data.lead.id) || 'enregistrée')}</strong>) a été transmise à l'équipe ingénieurs <strong>${esc(CHATBOT_CONFIG.companyName)}</strong>.</p><p style="font-size:0.76rem;color:#6e695e;">Un conseiller vous recontacte très vite. Pour un échange immédiat :</p>`,
            actionLinks: [{ label: 'Continuer sur WhatsApp ↗', href: waFollow, external: true }],
            chips: [{ label: 'Parcourir nos plans', action: 'wizard_start' }],
          });
        } catch (err) {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Réessayer l’envoi';
          }
          pushMessage({
            sender: 'bot',
            html: `<p>L'envoi automatique a rencontré un souci (${esc(err.message)}). Vous pouvez nous joindre directement sur WhatsApp :</p>`,
            actionLinks: [{ label: `WhatsApp ${CHATBOT_CONFIG.whatsappDisplay} ↗`, href: buildWhatsAppUrl(), external: true }],
          });
        }
      });
    });

    listEl.scrollTop = listEl.scrollHeight;
  }

  function updateContextBar() {
    const bar = document.getElementById('sidiChatContextBar');
    if (!bar) return;
    const plan = getCurrentPlanObj();
    if (!plan) {
      bar.hidden = true;
      return;
    }
    const lang = getLang();
    const title = (plan.title && plan.title[lang]) || plan.id;
    bar.hidden = false;
    bar.innerHTML = `
      <strong title="${esc(title)}">Modèle : ${esc(title)} (${esc(plan.id)})</strong>
      <span class="sidi-chat-context-badge">${esc(plan.surface)} m²</span>
    `;
  }

  function openChat() {
    isOpen = true;
    const win = document.getElementById('sidiChatWindow');
    const launcherWrap = document.getElementById('sidiChatLauncherWrap');
    if (win) win.hidden = false;
    if (launcherWrap) launcherWrap.style.display = 'none';
    ensureBootstrapData();
    updateContextBar();
    if (messages.length === 0) {
      messages = [buildWelcomeMessage()];
      saveHistory();
    }
    renderMessages();
    const input = document.getElementById('sidiChatInput');
    if (input) setTimeout(() => input.focus(), 60);
  }

  function closeChat() {
    isOpen = false;
    const win = document.getElementById('sidiChatWindow');
    const launcherWrap = document.getElementById('sidiChatLauncherWrap');
    if (win) win.hidden = true;
    if (launcherWrap) launcherWrap.style.display = 'flex';
  }

  function resetChat() {
    wizardState = null;
    messages = [buildWelcomeMessage()];
    saveHistory();
    renderMessages();
  }

  function mountWidget() {
    if (document.getElementById('sidiChatRoot')) return;

    const teaserDismissed = (() => {
      try {
        return sessionStorage.getItem(TEASER_DISMISSED_KEY) === '1';
      } catch (_) {
        return false;
      }
    })();

    const root = document.createElement('div');
    root.id = 'sidiChatRoot';
    root.className = 'sidi-chat-root';
    root.innerHTML = `
      <div class="sidi-chat-launcher-wrap" id="sidiChatLauncherWrap">
        ${
          !teaserDismissed && getCurrentPageKind() !== 'payment'
            ? `<div class="sidi-chat-teaser" id="sidiChatTeaser" role="button" tabindex="0">
                 <button type="button" class="sidi-chat-teaser-close" id="sidiChatTeaserClose" aria-label="Fermer l'aperçu">×</button>
                 <strong>Besoin d'aide pour choisir ?</strong>
                 Trouvez votre plan certifié &amp; votre budget en 30 sec.
               </div>`
            : ''
        }
        <button
          type="button"
          class="sidi-chat-launcher"
          id="sidiChatOpenBtn"
          aria-label="Ouvrir le Conseiller SIDI-CAM"
        >
          <span class="sidi-chat-launcher-avatar">
            <img src="public/logo-master-design-3d.jpg" alt="Master Design" />
          </span>
          <span class="sidi-chat-launcher-text">
            <span class="sidi-chat-launcher-title">${esc(CHATBOT_CONFIG.assistantName)}</span>
            <span class="sidi-chat-launcher-sub">
              <span class="sidi-chat-dot"></span> Guide &amp; Devis rapide
            </span>
          </span>
        </button>
      </div>

      <section
        class="sidi-chat-window"
        id="sidiChatWindow"
        role="dialog"
        aria-label="${esc(CHATBOT_CONFIG.assistantName)}"
        hidden
      >
        <header class="sidi-chat-head">
          <div class="sidi-chat-head-left">
            <span class="sidi-chat-launcher-avatar" style="width:36px;height:36px;">
              <img src="public/logo-master-design-3d.jpg" alt="Master Design" />
            </span>
            <div>
              <div class="sidi-chat-head-title">${esc(CHATBOT_CONFIG.assistantName)}</div>
              <div class="sidi-chat-head-sub">
                <span class="sidi-chat-dot"></span> ${esc(CHATBOT_CONFIG.companyName)} · Yaoundé
              </div>
            </div>
          </div>
          <div class="sidi-chat-head-actions">
            <button type="button" class="sidi-chat-icon-btn" id="sidiChatResetBtn" title="Nouvelle discussion" aria-label="Nouvelle discussion">↻</button>
            <button type="button" class="sidi-chat-icon-btn" id="sidiChatCloseBtn" title="Fermer" aria-label="Fermer le chat">×</button>
          </div>
        </header>

        <div class="sidi-chat-context-bar" id="sidiChatContextBar" hidden></div>

        <div class="sidi-chat-messages" id="sidiChatMessages" aria-live="polite"></div>

        <form class="sidi-chat-composer" id="sidiChatForm">
          <input
            type="text"
            id="sidiChatInput"
            class="sidi-chat-input"
            placeholder="Posez votre question (ex. Duplex 4 ch. BTC)..."
            autocomplete="off"
          />
          <button type="submit" class="sidi-chat-send">Envoyer</button>
        </form>

        <div class="sidi-chat-foot-note">
          ${esc(MODULE_NAMES.onigcValidation)} · ${esc(MODULE_NAMES.onacValidation)} · ${esc(MODULE_NAMES.flexPlan)} · ${esc(MODULE_NAMES.municipalityVerifier)}
        </div>
      </section>
    `;

    document.body.appendChild(root);

    // Load saved session history
    messages = loadHistory();

    document.getElementById('sidiChatOpenBtn')?.addEventListener('click', openChat);
    document.getElementById('sidiChatCloseBtn')?.addEventListener('click', closeChat);
    document.getElementById('sidiChatResetBtn')?.addEventListener('click', resetChat);

    const teaser = document.getElementById('sidiChatTeaser');
    const teaserClose = document.getElementById('sidiChatTeaserClose');
    if (teaserClose) {
      teaserClose.addEventListener('click', (e) => {
        e.stopPropagation();
        if (teaser) teaser.remove();
        try {
          sessionStorage.setItem(TEASER_DISMISSED_KEY, '1');
        } catch (_) {}
      });
    }
    if (teaser) {
      teaser.addEventListener('click', () => {
        teaser.remove();
        try {
          sessionStorage.setItem(TEASER_DISMISSED_KEY, '1');
        } catch (_) {}
        openChat();
      });
    }

    document.getElementById('sidiChatForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('sidiChatInput');
      if (!input) return;
      const val = input.value.trim();
      if (!val) return;
      input.value = '';
      handleFreeText(val);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen) closeChat();
    });

    global.addEventListener('sidicam:langchange', () => {
      if (isOpen) {
        updateContextBar();
        renderMessages();
      }
    });
  }

  global.SIDICAM = global.SIDICAM || {};
  global.SIDICAM.chatbot = { open: openChat, close: closeChat, reset: resetChat };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountWidget);
  } else {
    mountWidget();
  }
})(window);
