/**
 * SIDI-CAM — Internationalisation (FR / EN)
 * Master Design SARL — Yaoundé, Cameroun
 */
(function (global) {
  'use strict';

  const pricingCfg = global.SIDICAM_PRICING;
  const tierMonthlyText = (tierId, suffix) => {
    if (!pricingCfg || !Array.isArray(pricingCfg.PRO_B2B_TIERS)) return '';
    const tier = pricingCfg.PRO_B2B_TIERS.find((item) => item.id === tierId);
    if (!tier || tier.monthlyPrice == null) return '';
    return pricingCfg.formatDualPriceText(tier.monthlyPrice, { suffix });
  };

  const translations = {
    fr: {
      // Navigation & Brand
      'brand.subtitle': "Système d'Ingénierie Démocratisée & Urbanisme Numérique",
      'brand.by': 'Porté par Master Design SARL · Yaoundé, Cameroun',
      'nav.catalog': 'Catalogue de plans',
      'nav.flexplan': 'FlexPlan',
      'nav.simulator': 'Simulateur budget',
      'nav.permis': "Demande de permis d'Implanter/Bâtir",
      'nav.pro': 'Offre Pro / B2B',
      'nav.track': 'Suivre ma commande',
      'nav.cart': 'Panier',

      // Hero
      'hero.eyebrow': 'INGÉNIERIE BIOCLIMATIQUE · NORMES CEMAC & EUROCODES',
      'hero.title': "L'architecture certifiée et l'ingénierie de chantier accessibles à tous.",
      'hero.lead':
        "Accédez à des dossiers complets (plans architecturaux, notes de calcul conformes ONIGC / CEMAC & Eurocodes, DQE détaillé) valorisant nos matériaux locaux : BTC, pierre de taille, bois local et bambou.",
      'hero.cta.catalog': 'Explorer le catalogue',
      'hero.cta.simulator': 'Simuler mon budget chantier',
      'hero.badge.onigc': 'validation ONIGC & validation ONAC',
      'hero.badge.dqe': 'DQE & Structure inclus',
      'hero.badge.local': 'Matériaux locaux valorisés',
      'hero.stat.plans': 'Plans prêts à bâtir',
      'hero.stat.savings': 'Surcoûts évités via DQE',
      'hero.stat.from': 'Dossier complet dès',
      'hero.card.tag': 'DOSSIER TECHNIQUE COMPLET',
      'hero.card.title': 'Du plan d’architecte au DQE chiffré en FCFA',
      'hero.card.spec1': 'Architecture bioclimatique & ventilation naturelle',
      'hero.card.spec2': 'Notes de calcul béton armé / BTC (Eurocodes & CEMAC)',
      'hero.card.spec3': 'Devis Quantitatif & Estimatif (DQE) anti-surcoût',
      'hero.mat.stone': 'Pierre locale',
      'hero.mat.wood': 'Bois local',
      'hero.mat.bamboo': 'Bambou',

      // Section 1: Catalog
      'catalog.eyebrow': 'CATALOGUE E-COMMERCE DE PLANS',
      'catalog.title': 'Trouvez le plan adapté à votre terrain et à votre budget',
      'catalog.subtitle':
        'Filtrez par typologie, surface habitable, emprise au sol, nombre de chambres et approche bioclimatique.',
      'catalog.filters.title': 'Filtres techniques',
      'catalog.filters.reset': 'Réinitialiser',
      'catalog.filters.open': 'Filtrer les plans',
      'catalog.filters.close': 'Fermer',
      'catalog.filters.search': 'Rechercher un modèle ou une ville...',
      'catalog.filters.typology': 'Typologie',
      'catalog.filters.surface': 'Surface habitable (m²)',
      'catalog.filters.dimensions': 'Emprise max du terrain (m)',
      'catalog.filters.lengthMax': 'Longueur max (m)',
      'catalog.filters.widthMax': 'Largeur max (m)',
      'catalog.filters.lengthMin': 'Longueur min (m)',
      'catalog.filters.widthMin': 'Largeur min (m)',
      'catalog.filters.bedrooms': 'Chambres / suites',
      'catalog.filters.materials': 'Matériaux & bioclimatisme',
      'catalog.filters.budget': 'Budget max du dossier (FCFA)',
      'catalog.filters.all': 'Toutes',
      'catalog.sort.label': 'Trier par :',
      'catalog.sort.popular': 'Pertinence',
      'catalog.sort.priceAsc': 'Prix croissant',
      'catalog.sort.priceDesc': 'Prix décroissant',
      'catalog.sort.surfaceAsc': 'Surface croissante',
      'catalog.sort.surfaceDesc': 'Surface décroissante',
      'catalog.results.count': '{n} modèle(s) trouvé(s)',
      'catalog.empty.title': 'Aucun plan ne correspond à ces critères exacts',
      'catalog.empty.desc':
        'Élargissez l’emprise terrain, augmentez le budget maximal ou réinitialisez les filtres.',
      'catalog.card.badge.onigc': 'validation ONIGC / CEMAC',
      'catalog.card.surface': 'Surface',
      'catalog.card.footprint': 'Emprise',
      'catalog.card.bedrooms': 'Chambres',
      'catalog.card.pack': 'Contenu du pack',
      'catalog.card.btn.flex': 'Personnaliser (FlexPlan)',
      'catalog.card.btn.details': 'Voir détails',
      'catalog.card.btn.add': 'Ajouter au panier',
      'catalog.card.btn.added': 'Ajouté !',

      // Plan Details Modal
      'modal.close': 'Fermer',
      'modal.specs': 'Caractéristiques techniques',
      'modal.deliverables': 'Livrables du dossier',
      'modal.bioclimatic': 'Approche bioclimatique & matériaux',
      'modal.compliance': 'Conformité réglementaire',
      'modal.rooms': 'Distribution indicative des pièces',
      'modal.btn.flex': 'Adapter avec FlexPlan',
      'modal.btn.add': 'Ajouter au panier',

      // Section 2: FlexPlan
      'flex.eyebrow': 'MODIFICATION À LA CARTE · TARIFS FIXES',
      'flex.title': 'Module FlexPlan : adaptez votre plan en toute transparence',
      'flex.subtitle':
        'Sélectionnez un modèle du catalogue et cochez uniquement les adaptations nécessaires à votre parcelle. Chaque modification est chiffrée à tarif fixe en FCFA.',
      'flex.step1': '1. Choisir le plan de base',
      'flex.step2': '2. Sélectionner vos adaptations FlexPlan',
      'flex.step3': '3. Contraintes terrain (optionnel)',
      'flex.notes.placeholder':
        'Ex : Terrain en pente à Simbock, façade orientée Ouest, ajout d’une citerne enterrée...',
      'flex.summary.title': 'Récapitulatif FlexPlan',
      'flex.summary.base': 'Plan de base sélectionné',
      'flex.summary.options': 'Options FlexPlan sélectionnées',
      'flex.summary.none': 'Aucune option cochée — dossier standard sélectionné.',
      'flex.summary.total': 'Total estimé du pack personnalisé',
      'flex.summary.delay': 'Délai de livraison numérique : 48h à 72h ouvrées',
      'flex.btn.add': 'Ajouter ce pack personnalisé au panier',

      // Section 3: Simulator
      'sim.eyebrow': 'SIMULATEUR BUDGÉTAIRE DE CHANTIER',
      'sim.title': 'Estimez le coût réel de construction avant le premier coup de pioche',
      'sim.subtitle':
        'Obtenez un chiffrage indicatif en FCFA adapté au marché camerounais selon votre surface, la hauteur du bâti, le système constructif et la localisation.',
      'sim.param.surface': 'Surface à construire (m²)',
      'sim.param.type': 'Type de bâtiment',
      'sim.param.system': 'Système constructif & matériaux',
      'sim.param.location': 'Localisation du chantier',
      'sim.type.plainpied': 'Plain-pied (RDC)',
      'sim.type.r1': 'Duplex / R+1',
      'sim.type.r2r3': 'Immeuble R+2 / R+3',
      'sim.sys.parpaing': 'Mixte / Parpaing standard & Béton armé',
      'sim.sys.btc': 'BTC & Matériaux locaux (Pierre, Bois local)',
      'sim.sys.standing': 'Finition standing (Béton + Menuiserie alu/bois)',
      'sim.loc.metropole': 'Yaoundé / Douala (zone urbaine)',
      'sim.loc.region': 'Autre ville / Périurbain (ex. Bafoussam, Kribi, Ngaoundéré)',
      'sim.result.title': 'Estimation budgétaire globale du chantier',
      'sim.result.perSqm': 'Coût moyen estimé',
      'sim.result.breakdown': 'Répartition indicative des postes de dépense',
      'sim.post.gros': 'Gros œuvre, fondations & structure',
      'sim.post.murs': 'Élévation murs, matériaux locaux & toiture',
      'sim.post.second': 'Second œuvre, fluides & finitions',
      'sim.insight.btc':
        'Avantage BTC & matériaux locaux : réduction estimée jusqu’à 14 % sur le poste murs/climatisation grâce à l’inertie thermique naturelle.',
      'sim.alert.title': 'Pourquoi le DQE et les études techniques sont indispensables ?',
      'sim.alert.text':
        'Au Cameroun, l’absence de Devis Quantitatif et Estimatif (DQE) et de note de calcul géotechnique entraîne en moyenne +20 % à +35 % de surcoûts imprévus (ferraillage surdimensionné ou insuffisant, gaspillage de ciment, reprises de maçonnerie). Nos dossiers SIDI-CAM sécurisent votre budget dès le démarrage.',
      'sim.btn.matching': 'Voir les plans compatibles avec cette surface',

      // Section 4: Pro / B2B
      'pro.eyebrow': 'OFFRE PRO / B2B & URBANISME NUMÉRIQUE',
      'pro.title': 'Solutions pour promoteurs, maîtres d’œuvre et collectivités',
      'pro.subtitle':
        'Master Design SARL accompagne les acteurs du bâtiment et les communes dans la standardisation technique, la conformité CEMAC et le pilotage budgétaire.',
      'pro.tier1.name': 'Pack Artisan & Chantier',
      'pro.tier1.price': tierMonthlyText('artisan', '/mois'),
      'pro.tier1.desc': 'Idéal pour chefs de chantier, PME BTP et auto-constructeurs encadrés.',
      'pro.tier1.f1': 'Accès aux fiches d’exécution BTC & béton armé',
      'pro.tier1.f2': 'Modèles DQE Excel paramétrables en FCFA',
      'pro.tier1.f3': '1 consultation technique visio / mois (Yaoundé)',
      'pro.tier2.name': 'Pack Promoteur & Immobilier',
      'pro.tier2.price': tierMonthlyText('promoteur', '/mois'),
      'pro.tier2.desc': 'Conçu pour promoteurs locatifs, lotisseurs et diaspora multi-projets.',
      'pro.tier2.f1': '3 dossiers complets R+1 à R+3 / trimestre',
      'pro.tier2.f2': 'Adaptations FlexPlan prioritaires sous 48h',
      'pro.tier2.f3': 'validation ONIGC & validation ONAC / Vérificateur Mairie',
      'pro.tier3.name': 'Partenariat Collectivités & B2B',
      'pro.tier3.price': 'Sur devis FCFA',
      'pro.tier3.desc': 'Mairies, programmes d’habitat social, ONG et aménageurs urbains.',
      'pro.tier3.f1': 'Bibliothèque de plans-types communaux bioclimatiques',
      'pro.tier3.f2': 'Formation des équipes locales aux matériaux BTC/bois',
      'pro.tier3.f3': 'Système SIG & urbanisme numérique sur mesure',
      'pro.btn.contact': 'Demander une démo B2B',
      'pro.toast': 'Demande B2B enregistrée — Master Design SARL (Yaoundé) vous répond sous 24h.',

      // Cart Drawer
      'cart.title': 'Votre Panier SIDI-CAM',
      'cart.empty.title': 'Votre panier est vide',
      'cart.empty.desc':
        'Ajoutez un dossier architectural du catalogue ou configurez une adaptation sur mesure via FlexPlan.',
      'cart.empty.cta': 'Parcourir le catalogue',
      'cart.item.base': 'Dossier de base',
      'cart.item.flex': 'Options FlexPlan',
      'cart.item.remove': 'Retirer',
      'cart.subtotal': 'Sous-total TTC',
      'cart.payment.label': 'Mode de règlement simulé (prêt pour API paiement)',
      'cart.payment.momo': 'MTN MoMo / Orange Money',
      'cart.payment.card': 'Carte bancaire (Visa / Mastercard)',
      'cart.payment.bank': 'Virement bancaire / Agence Yaoundé',
      'cart.checkout': 'Valider ma commande',
      'cart.clear': 'Vider le panier',
      'cart.confirm.title': 'Commande simulée enregistrée !',
      'cart.confirm.desc':
        'Référence {ref} — Total : {total}. Les liens de téléchargement DWG/PDF/DQE et le suivi Master Design SARL sont prêts pour connexion à votre passerelle de paiement.',

      // Footer
      'footer.tagline': 'Design your future — Architecture bioclimatique & Ingénierie démocratisée.',
      'footer.location': 'Master Design SARL · Yaoundé, Cameroun',
      'footer.logoSlot': 'Emplacement Logo Circulaire Master Design (fond clair ou #042e38 uniquement)',
      'footer.standards': 'Référentiels : validation ONIGC · validation ONAC · Vérificateur Mairie · Normes CEMAC · Eurocodes',
    },

    en: {
      // Navigation & Brand
      'brand.subtitle': 'Democratized Engineering & Digital Urbanism System',
      'brand.by': 'Powered by Master Design SARL · Yaoundé, Cameroon',
      'nav.catalog': 'Plan Catalog',
      'nav.flexplan': 'FlexPlan',
      'nav.simulator': 'Budget Simulator',
      'nav.permis': 'Building / Siting Permit',
      'nav.pro': 'Pro / B2B',
      'nav.track': 'Track my order',
      'nav.cart': 'Cart',

      // Hero
      'hero.eyebrow': 'BIOCLIMATIC ENGINEERING · CEMAC & EUROCODE STANDARDS',
      'hero.title': 'Certified architecture & site engineering accessible to everyone.',
      'hero.lead':
        'Access complete technical packages (architectural drawings, ONIGC / CEMAC & Eurocode structural calculations, itemized BOQ/DQE) championing local Cameroonian materials: CEB/BTC, cut stone, local timber, and bamboo.',
      'hero.cta.catalog': 'Browse Plan Catalog',
      'hero.cta.simulator': 'Estimate Build Budget',
      'hero.badge.onigc': 'validation ONIGC & validation ONAC',
      'hero.badge.dqe': 'BOQ & Structure Included',
      'hero.badge.local': 'Local Materials First',
      'hero.stat.plans': 'Build-ready plans',
      'hero.stat.savings': 'Cost overruns avoided via BOQ',
      'hero.stat.from': 'Full package starting at',
      'hero.card.tag': 'COMPLETE TECHNICAL PACKAGE',
      'hero.card.title': 'From architectural blueprints to itemized FCFA BOQ',
      'hero.card.spec1': 'Bioclimatic architecture & natural cross-ventilation',
      'hero.card.spec2': 'Reinforced concrete / CEB calculations (Eurocodes & CEMAC)',
      'hero.card.spec3': 'Itemized Bill of Quantities (DQE) to prevent overruns',
      'hero.mat.stone': 'Local stone',
      'hero.mat.wood': 'Local timber',
      'hero.mat.bamboo': 'Bamboo',

      // Section 1: Catalog
      'catalog.eyebrow': 'E-COMMERCE PLAN CATALOG',
      'catalog.title': 'Find the plan tailored to your plot and budget',
      'catalog.subtitle':
        'Filter by typology, habitable floor area, plot footprint, bedrooms, and bioclimatic materials.',
      'catalog.filters.title': 'Technical Filters',
      'catalog.filters.reset': 'Reset',
      'catalog.filters.open': 'Filter plans',
      'catalog.filters.close': 'Close',
      'catalog.filters.search': 'Search a model or city...',
      'catalog.filters.typology': 'Typology',
      'catalog.filters.surface': 'Habitable Area (m²)',
      'catalog.filters.dimensions': 'Max Plot Footprint (m)',
      'catalog.filters.lengthMax': 'Max Length (m)',
      'catalog.filters.widthMax': 'Max Width (m)',
      'catalog.filters.lengthMin': 'Min Length (m)',
      'catalog.filters.widthMin': 'Min Width (m)',
      'catalog.filters.bedrooms': 'Bedrooms / Suites',
      'catalog.filters.materials': 'Materials & Bioclimatic Approach',
      'catalog.filters.budget': 'Max Package Budget (FCFA)',
      'catalog.filters.all': 'All',
      'catalog.sort.label': 'Sort by:',
      'catalog.sort.popular': 'Relevance',
      'catalog.sort.priceAsc': 'Price: Low to High',
      'catalog.sort.priceDesc': 'Price: High to Low',
      'catalog.sort.surfaceAsc': 'Area: Small to Large',
      'catalog.sort.surfaceDesc': 'Area: Large to Small',
      'catalog.results.count': '{n} model(s) found',
      'catalog.empty.title': 'No plans match these exact criteria',
      'catalog.empty.desc':
        'Try widening the plot footprint, increasing the max budget, or resetting filters.',
      'catalog.card.badge.onigc': 'validation ONIGC / CEMAC',
      'catalog.card.surface': 'Area',
      'catalog.card.footprint': 'Footprint',
      'catalog.card.bedrooms': 'Bedrooms',
      'catalog.card.pack': 'Package contents',
      'catalog.card.btn.flex': 'Customize (FlexPlan)',
      'catalog.card.btn.details': 'View details',
      'catalog.card.btn.add': 'Add to cart',
      'catalog.card.btn.added': 'Added!',

      // Plan Details Modal
      'modal.close': 'Close',
      'modal.specs': 'Technical Specifications',
      'modal.deliverables': 'Package Deliverables',
      'modal.bioclimatic': 'Bioclimatic Strategy & Materials',
      'modal.compliance': 'Regulatory Compliance',
      'modal.rooms': 'Indicative Room Layout',
      'modal.btn.flex': 'Customize with FlexPlan',
      'modal.btn.add': 'Add to cart',

      // Section 2: FlexPlan
      'flex.eyebrow': 'A LA CARTE ADAPTATION · FIXED PRICING',
      'flex.title': 'FlexPlan Module: tailor your blueprint transparently',
      'flex.subtitle':
        'Pick a base plan from the catalog and select only the modifications your plot requires. Every component has a fixed, upfront price in FCFA.',
      'flex.step1': '1. Select base plan',
      'flex.step2': '2. Choose FlexPlan adaptations',
      'flex.step3': '3. Plot notes (optional)',
      'flex.notes.placeholder':
        'E.g.: Sloped plot in Simbock, West-facing frontage, underground rainwater tank...',
      'flex.summary.title': 'FlexPlan Summary',
      'flex.summary.base': 'Selected base plan',
      'flex.summary.options': 'Selected FlexPlan options',
      'flex.summary.none': 'No options checked — standard blueprint selected.',
      'flex.summary.total': 'Estimated Custom Package Total',
      'flex.summary.delay': 'Digital delivery lead time: 48h to 72h business days',
      'flex.btn.add': 'Add custom package to cart',

      // Section 3: Simulator
      'sim.eyebrow': 'CONSTRUCTION BUDGET SIMULATOR',
      'sim.title': 'Estimate your real construction cost before breaking ground',
      'sim.subtitle':
        'Get an indicative FCFA estimate calibrated to the Cameroonian market based on area, building height, construction system, and location.',
      'sim.param.surface': 'Floor area to build (m²)',
      'sim.param.type': 'Building type',
      'sim.param.system': 'Construction system & materials',
      'sim.param.location': 'Site location',
      'sim.type.plainpied': 'Single-story (Ground floor)',
      'sim.type.r1': 'Duplex / G+1',
      'sim.type.r2r3': 'Apartment Building G+2 / G+3',
      'sim.sys.parpaing': 'Mixed / Standard Concrete Blocks & RC',
      'sim.sys.btc': 'CEB (BTC) & Local Materials (Stone, Timber)',
      'sim.sys.standing': 'High-end Finish (RC + Aluminum/Timber Joinery)',
      'sim.loc.metropole': 'Yaoundé / Douala (urban center)',
      'pro.loc.region': 'Other city / Peri-urban',
      'sim.loc.region': 'Other city / Peri-urban (Bafoussam, Kribi, Ngaoundéré)',
      'sim.result.title': 'Estimated Total Construction Budget',
      'sim.result.perSqm': 'Estimated average cost',
      'sim.result.breakdown': 'Indicative Cost Breakdown',
      'sim.post.gros': 'Structural shell, foundations & RC',
      'sim.post.murs': 'Walls, local masonry & roofing',
      'sim.post.second': 'MEP, plumbing, electrical & finishes',
      'sim.insight.btc':
        'CEB & Local Materials Advantage: estimated up to 14% savings on walling and cooling needs thanks to natural thermal inertia.',
      'sim.alert.title': 'Why a BOQ (DQE) and technical studies are critical',
      'sim.alert.text':
        'In Cameroon, building without an itemized Bill of Quantities (DQE) and geotechnical/structural calculations leads to +20% to +35% unexpected cost overruns. SIDI-CAM technical dossiers protect your budget from day one.',
      'sim.btn.matching': 'View plans matching this floor area',

      // Section 4: Pro / B2B
      'pro.eyebrow': 'PRO / B2B OFFER & DIGITAL URBANISM',
      'pro.title': 'Solutions for developers, contractors & municipalities',
      'pro.subtitle':
        'Master Design SARL supports construction professionals and local councils with technical standardization, CEMAC compliance, and cost control.',
      'pro.tier1.name': 'Contractor & Site Pack',
      'pro.tier1.price': tierMonthlyText('artisan', '/month'),
      'pro.tier1.desc': 'Ideal for site supervisors, SMEs, and guided self-builders.',
      'pro.tier1.f1': 'Access to CEB & reinforced concrete detail sheets',
      'pro.tier1.f2': 'Customizable FCFA Excel BOQ (DQE) templates',
      'pro.tier1.f3': '1 monthly technical video review (Yaoundé team)',
      'pro.tier2.name': 'Developer & Real Estate Pack',
      'pro.tier2.price': tierMonthlyText('promoteur', '/month'),
      'pro.tier2.desc': 'Built for rental developers, subdivisions, and diaspora investors.',
      'pro.tier2.f1': '3 full G+1 to G+3 technical packages / quarter',
      'pro.tier2.f2': 'Priority 48h FlexPlan adaptations',
      'pro.tier2.f3': 'validation ONIGC & validation ONAC / Vérificateur Mairie',
      'pro.tier3.name': 'Municipalities & B2B Partnership',
      'pro.tier3.price': 'Custom Quote FCFA',
      'pro.tier3.desc': 'City councils, social housing programs, NGOs, and urban planners.',
      'pro.tier3.f1': 'Library of municipal bioclimatic standard plans',
      'pro.tier3.f2': 'Local crew training in CEB & local timber building',
      'pro.tier3.f3': 'Custom GIS & digital urbanism deployment',
      'pro.btn.contact': 'Request B2B Demo',
      'pro.toast': 'B2B request logged — Master Design SARL (Yaoundé) will reply within 24h.',

      // Cart Drawer
      'cart.title': 'Your SIDI-CAM Cart',
      'cart.empty.title': 'Your cart is empty',
      'cart.empty.desc':
        'Add an architectural package from the catalog or configure a custom adaptation in FlexPlan.',
      'cart.empty.cta': 'Browse catalog',
      'cart.item.base': 'Base package',
      'cart.item.flex': 'FlexPlan options',
      'cart.item.remove': 'Remove',
      'cart.subtotal': 'Subtotal (incl. tax)',
      'cart.payment.label': 'Simulated payment method (ready for gateway API)',
      'cart.payment.momo': 'MTN MoMo / Orange Money',
      'cart.payment.card': 'Credit / Debit Card (Visa / Mastercard)',
      'cart.payment.bank': 'Bank Transfer / Yaoundé Office',
      'cart.checkout': 'Confirm Order',
      'cart.clear': 'Clear cart',
      'cart.confirm.title': 'Simulated order recorded!',
      'cart.confirm.desc':
        'Reference {ref} — Total: {total}. Your DWG/PDF/BOQ download links and Master Design SARL tracking are ready to wire to your payment gateway.',

      // Footer
      'footer.tagline': 'Design your future — Bioclimatic architecture & democratized engineering.',
      'footer.location': 'Master Design SARL · Yaoundé, Cameroon',
      'footer.logoSlot': 'Master Design Circular Logo Slot (light or #042e38 background only)',
      'footer.standards': 'Standards: validation ONIGC · validation ONAC · Vérificateur Mairie · CEMAC Norms · Eurocodes',
    },
  };

  let currentLang = 'fr';

  function t(key, vars) {
    const dict = translations[currentLang] || translations.fr;
    let str = dict[key] || translations.fr[key] || key;
    if (vars) {
      Object.keys(vars).forEach((k) => {
        str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
      });
    }
    return str;
  }

  function formatFCFA(amount, suffix) {
    return global.SIDICAM_PRICING.formatFCFA(amount, suffix);
  }

  function formatUSD(amount, suffix) {
    return global.SIDICAM_PRICING.formatUSD(amount, suffix);
  }

  function formatDualPriceText(amount, options) {
    return global.SIDICAM_PRICING.formatDualPriceText(amount, options);
  }

  function renderDualPriceHtml(amount, options) {
    return global.SIDICAM_PRICING.renderDualPriceHtml(amount, options);
  }

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'fr';
    document.documentElement.lang = currentLang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      el.setAttribute('placeholder', t(key));
    });
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.lang === currentLang);
    });
    if (typeof global.SIDICAM_ON_LANG_CHANGE === 'function') {
      global.SIDICAM_ON_LANG_CHANGE(currentLang);
    }
  }

  function getLang() {
    return currentLang;
  }

  global.SIDICAM = global.SIDICAM || {};
  global.SIDICAM.i18n = {
    t,
    setLang,
    getLang,
    formatFCFA,
    formatUSD,
    formatDualPriceText,
    renderDualPriceHtml,
  };
})(window);
