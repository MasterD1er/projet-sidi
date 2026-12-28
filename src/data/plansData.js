/**
 * SIDI-CAM — Données centralisées des plans, taxonomie technique, validateurs ONIGC/ONAC
 * et jeux de données initiaux.
 * Source de vérité unique (UMD : compatible Node.js CommonJS + Navigateur).
 * Master Design SARL — Yaoundé, Cameroun ("Design your future")
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const pricingConfig = require('../config/pricing');
    module.exports = factory(pricingConfig);
  } else {
    root.SIDICAM_PLANS_DATA = factory(root.SIDICAM_PRICING);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (pricingConfig) {
  'use strict';

  const {
    buildDefaultFlexOptions,
    PACK_PRICING_DEFAULTS,
    PRO_B2B_TIERS,
    MODULE_NAMES,
    formatDualPriceText,
  } = pricingConfig;

  const getTierPrice = (tierId) => {
    const found = (PRO_B2B_TIERS || []).find((t) => t.id === tierId);
    return found && found.monthlyPrice != null ? found.monthlyPrice : 0;
  };

  /* ==================== 1. TAXONOMIE & RÉFÉRENTIELS MÉTIER ==================== */
  const TYPOLOGIES = [
    { id: 'plain-pied', adminValue: 'Plain-pied', fr: 'Plain-pied', en: 'Single-story' },
    { id: 'duplex', adminValue: 'Duplex', fr: 'Duplex', en: 'Duplex' },
    { id: 'immeuble', adminValue: 'R+1 à R+3', fr: 'Immeuble R+1 à R+3', en: 'Building G+1 to G+3' },
    { id: 'economique', adminValue: 'Économique', fr: 'Habitat économique', en: 'Affordable Eco-Home' },
  ];

  const MATERIAL_TAGS = [
    { id: 'btc', fr: 'BTC (Terre comprimée)', en: 'CEB (Compressed Earth)' },
    { id: 'parpaing', fr: 'Parpaing / Béton armé', en: 'Concrete Blocks / RC' },
    { id: 'bois-bambou', fr: 'Bois local & Bambou', en: 'Local Timber & Bamboo' },
    { id: 'ventilation', fr: 'Ventilation naturelle', en: 'Natural Ventilation' },
  ];

  const BIOCLIMATIC_CHOICES = [
    {
      id: 'ventilation',
      fr: 'Ventilation naturelle traversante',
      en: 'Cross natural ventilation',
    },
    {
      id: 'debords',
      fr: 'Débords solaires & brise-soleil',
      en: 'Solar overhangs & shading louvers',
    },
    {
      id: 'eau',
      fr: 'Récupération & stockage eau de pluie',
      en: 'Rainwater harvesting & storage',
    },
    {
      id: 'inertie',
      fr: 'Inertie thermique / patio végétalisé',
      en: 'Thermal mass / planted courtyard',
    },
  ];

  const NORMS_CHOICES = ['Eurocodes 2 & 8', 'Eurocode 5', 'Normes CEMAC', 'ANOR', 'CCTG', 'DTU 20.1'];

  const CONSTRUCTIVE_SYSTEMS = [
    { value: 'BTC', label: 'BTC (Blocs de Terre Comprimée)' },
    { value: 'Parpaing / Béton armé', label: 'Parpaing / Béton armé' },
    { value: 'Pierre de taille', label: 'Pierre de taille & maçonnerie locale' },
    { value: 'Bois / Bambou', label: 'Bois local & Bambou' },
  ];

  const FOUNDATION_TYPES = [
    'Semelles filantes & soubassement pierre',
    'Semelles isolées béton armé',
    'Semelles filantes économiques',
    'Radier général (zone hydromorphe)',
    'Plots béton & soubassement pierre',
  ];

  const DELIVERABLE_LABELS = {
    pdf: 'Plans d’architecture cotés (PDF)',
    dwg: 'Source CAO modifiable (DWG)',
    rsa: 'Note de calcul structure (RSA / PDF)',
    dqe: 'Devis Quantitatif & Estimatif (DQE Excel/PDF)',
  };

  const CAO_FORMAT_OPTIONS = [
    { key: 'dwg', label: 'AutoCAD (.dwg)', accept: '.dwg' },
    { key: 'rvt', label: 'Autodesk Revit (.rvt)', accept: '.rvt' },
    { key: 'pln', label: 'ArchiCAD (.pln)', accept: '.pln' },
    { key: 'dxf', label: 'DXF Universel (.dxf)', accept: '.dxf' },
    { key: 'ifc', label: 'BIM / IFC (.ifc)', accept: '.ifc' },
    { key: 'skp', label: 'SketchUp (.skp)', accept: '.skp' },
  ];

  const ORDER_STATUSES = [
    'En attente de paiement',
    'Payé',
    'En modification',
    'Livré',
    'Annulé',
  ];

  const LEAD_STATUSES = ['Nouveau', 'Contacté', 'Converti'];

  const MUNICIPALITY_VERDICTS = ['Conforme', 'Réserve technique', 'Anomalie / Rejet'];

  const STAFF_STATUSES = ['Actif', 'Suspendu'];

  const STAFF_ROLES = [
    {
      id: 'engineer',
      order: 'ONIGC',
      badge: 'ONIGC',
      label: `Validateur — ${MODULE_NAMES.onigcValidation}`,
      shortLabel: MODULE_NAMES.onigcValidation,
      description: 'Ingénieur Génie Civil : révision technique, visas structurels, FlexPlan & QR.',
      regLabel: 'N° d’inscription ONIGC',
      regPlaceholder: 'Ex : ONIGC N° 0845-GC',
      specialtyPlaceholder: 'Ex : Structures Béton & BTC',
      idPrefix: 'STAFF-ONIGC',
      isValidator: true,
    },
    {
      id: 'onac',
      order: 'ONAC',
      badge: 'ONAC',
      label: `Validateur — ${MODULE_NAMES.onacValidation}`,
      shortLabel: MODULE_NAMES.onacValidation,
      description: 'Architecte ONAC : conformité architecturale, bioclimatisme, visas plans & QR.',
      regLabel: 'N° d’inscription ONAC',
      regPlaceholder: 'Ex : ONAC N° 0312-AR',
      specialtyPlaceholder: 'Ex : Architecture Bioclimatique',
      idPrefix: 'STAFF-ONAC',
      isValidator: true,
    },
    {
      id: 'mairie',
      order: 'MAIRIE',
      badge: 'Mairie',
      label: `Agent — ${MODULE_NAMES.municipalityVerifier}`,
      shortLabel: MODULE_NAMES.municipalityVerifier,
      description: 'Agent de collectivité : contrôle QR permis de bâtir & journal d’audit municipal.',
      regLabel: 'Mairie / Collectivité',
      regPlaceholder: 'Ex : Mairie de Yaoundé 5e',
      specialtyPlaceholder: 'Ex : Service Urbanisme & Permis de Bâtir',
      idPrefix: 'STAFF-MAIRIE',
      isValidator: false,
    },
    {
      id: 'admin',
      order: 'ADMIN',
      badge: 'Admin',
      label: 'Administrateur Master Design',
      shortLabel: 'Administrateur',
      description: `Accès complet ${MODULE_NAMES.platform} : catalogue, tarifs FCFA, commandes & gestion des comptes.`,
      regLabel: 'Direction / Service',
      regPlaceholder: 'Ex : Direction Technique',
      specialtyPlaceholder: 'Ex : Coordination Générale',
      idPrefix: 'STAFF-ADMIN',
      isValidator: false,
    },
  ];

  function getStaffRoleMeta(roleId) {
    return STAFF_ROLES.find((r) => r.id === roleId) || STAFF_ROLES[0];
  }

  /* ==================== 2. VALIDATEURS ONIGC & ONAC ==================== */
  const ENGINEERS_ONIGC = [
    { id: 'eng-1', name: 'Ing. Jean-Marc Etoundi', reg: 'ONIGC N° 0412-GC', order: 'ONIGC', specialty: 'Structures Béton & BTC' },
    { id: 'eng-2', name: 'Ing. Clarisse Ngo Bilong', reg: 'ONIGC N° 0589-ST', order: 'ONIGC', specialty: 'Bioclimatisme & Bois' },
    { id: 'eng-3', name: 'Ing. Patrick Kouam Fotso', reg: 'ONIGC N° 0724-GC', order: 'ONIGC', specialty: 'Immeubles R+2 / R+5' },
    { id: 'arch-1', name: 'Arch. Samuel Ndi', reg: 'ONAC N° 0218-AR', order: 'ONAC', specialty: 'Architecture Bioclimatique' },
  ];

  /* ==================== 3. CATALOGUE MAÎTRE DES PLANS ==================== */
  const DEFAULT_MAIN_IMAGE = 'assets/plans/plan-mfoundi-btc.jpg';

  const SEED_PROJECTS = [
    {
      id: 'MD-BTC-115',
      name: 'Villa Mfoundi BTC',
      nameEn: 'Mfoundi CEB Villa',
      typology: 'Plain-pied',
      style: 'Bioclimatique contemporain',
      status: 'publie',
      badges: ['validation ONIGC', 'validation ONAC', 'BTC & Bois local'],
      surfaceHabitable: 115,
      surfaceAnnexe: 24,
      length: 14,
      width: 10,
      plotMinLength: 18,
      plotMinWidth: 14,
      bedrooms: 3,
      suites: 1,
      bathrooms: 2,
      parking: 2,
      roofType: 'Toiture 2 pentes ventilée',
      constructiveSystem: 'BTC',
      bioclimaticOptions: ['ventilation', 'debords', 'eau'],
      foundationType: 'Semelles filantes & soubassement pierre',
      mainImage: 'assets/plans/plan-mfoundi-btc.jpg',
      gallery3d: ['assets/plans/plan-mfoundi-btc.jpg'],
      blueprintFiles: ['Plan_RDC_Mfoundi_Filigrane.pdf'],
      deliverables: {
        pdf: 'MD-BTC-115_Archi.pdf',
        dwg: 'MD-BTC-115_Plans.dwg',
        rsa: 'MD-BTC-115_Note_Calcul_RSA.pdf',
        dqe: 'MD-BTC-115_DQE_FCFA.xlsx',
      },
      onigcValidated: true,
      onacValidated: true,
      engineerId: 'eng-1',
      norms: ['Eurocodes 2 & 8', 'Normes CEMAC', 'DTU 20.1'],
      qrCodeId: 'SIDI-QR-2026-0115',
      priceFullPack: 100000,
      priceCalcOnly: 40000,
      dqeQuantities: { cementBags: 210, steelKg: 1450, blocksCount: 4200, timberM3: 4.5 },
      flexOptions: buildDefaultFlexOptions(),
      popularRank: 1,
      frontMeta: {
        dominantMaterial: { fr: 'BTC & Bois local', en: 'CEB & Local Timber' },
        materials: ['btc', 'ventilation'],
        pack: { fr: 'Plans archi + Structure + DQE', en: 'Arch Plans + Structure + BOQ' },
        compliance: {
          fr: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocodes 2 & 8 · Normes CEMAC climat chaud-humide`,
          en: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocodes 2 & 8 · CEMAC Tropical Standards`,
        },
        bioclimaticNote: {
          fr: 'Murs en Blocs de Terre Comprimée (BTC) de 22 cm à forte inertie thermique, débord de toiture de 1,20 m protégeant du soleil zénithal et ventilation traversante Nord-Sud.',
          en: '22 cm Compressed Earth Block (CEB) walls for thermal mass, 1.20 m roof overhangs shielding facades, and North-South cross-ventilation.',
        },
        deliverables: {
          fr: [
            'Plans d’architecture cotés (PDF + DWG) : RDC, toiture, 4 façades, 2 coupes',
            'Note de calcul structurel & plan de ferraillage fondations / chaînages',
            'Devis Quantitatif & Estimatif (DQE) complet en FCFA (format Excel & PDF)',
            'Carnet de calepinage BTC et détails menuiseries bois local',
          ],
          en: [
            'Dimensioned architectural plans (PDF + DWG): floor, roof, 4 elevations, 2 sections',
            'Structural calculation note & footing/tie-beam reinforcement drawings',
            'Complete itemized Bill of Quantities (BOQ/DQE) in FCFA (Excel & PDF)',
            'CEB masonry layout guide and local timber joinery details',
          ],
        },
        rooms: {
          fr: ['Séjour traversant 32 m²', 'Cuisine + cellier 14 m²', '1 Suite parentale + dressing', '2 Chambres enfants', 'Véranda bioclimatique 18 m²'],
          en: ['Cross-ventilated living 32 m²', 'Kitchen + pantry 14 m²', '1 Master suite + walk-in', '2 Bedrooms', 'Bioclimatic veranda 18 m²'],
        },
      },
    },
    {
      id: 'MD-DPX-210',
      name: 'Duplex Bastos Bioclimatique',
      nameEn: 'Bastos Bioclimatic Duplex',
      typology: 'Duplex',
      style: 'Moderne tropical',
      status: 'publie',
      badges: ['validation ONIGC', 'validation ONAC', 'Ventilation naturelle'],
      surfaceHabitable: 210,
      surfaceAnnexe: 38,
      length: 16,
      width: 12,
      plotMinLength: 21,
      plotMinWidth: 16,
      bedrooms: 4,
      suites: 4,
      bathrooms: 4,
      parking: 2,
      roofType: 'Toiture terrasse + acrotères',
      constructiveSystem: 'Parpaing / Béton armé',
      bioclimaticOptions: ['ventilation', 'debords', 'inertie'],
      foundationType: 'Semelles isolées béton armé',
      mainImage: 'assets/plans/plan-bastos-duplex.jpg',
      gallery3d: ['assets/plans/plan-bastos-duplex.jpg'],
      blueprintFiles: ['Duplex_Bastos_RDC_R1.pdf'],
      deliverables: {
        pdf: 'MD-DPX-210_Archi.pdf',
        dwg: 'MD-DPX-210_Plans.dwg',
        rsa: 'MD-DPX-210_Note_Calcul_RSA.pdf',
        dqe: 'MD-DPX-210_DQE_FCFA.xlsx',
      },
      onigcValidated: true,
      onacValidated: true,
      engineerId: 'eng-3',
      norms: ['Eurocodes 2 & 8', 'Normes CEMAC'],
      qrCodeId: 'SIDI-QR-2026-0210',
      priceFullPack: 175000,
      priceCalcOnly: 65000,
      dqeQuantities: { cementBags: 440, steelKg: 3800, blocksCount: 6800, timberM3: 3.2 },
      flexOptions: buildDefaultFlexOptions(),
      popularRank: 2,
      frontMeta: {
        dominantMaterial: { fr: 'BTC / Béton & Brise-soleil', en: 'CEB / RC & Louvers' },
        materials: ['btc', 'parpaing', 'ventilation'],
        pack: { fr: 'Plans archi + Structure + MEP + DQE', en: 'Arch + Structure + MEP + BOQ' },
        compliance: {
          fr: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocode 2 · Conforme règlement urbanisme Yaoundé`,
          en: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocode 2 · Compliant with Yaoundé Zoning`,
        },
        bioclimaticNote: {
          fr: 'Double hauteur ventilée avec effet cheminée, brise-soleil orientables en façade Ouest et façade hybride béton armé + remplissage BTC.',
          en: 'Stack-effect double-height atrium, West-facing shading louvers, and hybrid RC frame with CEB infill.',
        },
        deliverables: {
          fr: [
            'Dossier architectural complet RDC + R+1 + toiture terrasse',
            'Plans d’exécution structure béton armé (poteaux, poutres, dalle pleine)',
            'Schémas plomberie, assainissement (fosse septique) & électricité',
            'DQE détaillé par corps d’état en FCFA',
          ],
          en: [
            'Complete architectural package Ground + 1st floor + roof terrace',
            'Reinforced concrete execution drawings (columns, beams, slabs)',
            'Plumbing, septic/drainage & electrical schematics',
            'Detailed trade-by-trade BOQ (DQE) in FCFA',
          ],
        },
        rooms: {
          fr: ['Double séjour + salle à manger 48 m²', 'Cuisine équipée + buanderie', '4 Suites avec salles d’eau', 'Bureau & terrasse panoramique'],
          en: ['Double living & dining 48 m²', 'Kitchen + laundry', '4 En-suite bedrooms', 'Home office & panoramic terrace'],
        },
      },
    },
    {
      id: 'MD-IMM-360',
      name: 'Immeuble Biyem-Assi R+2 Locatif',
      nameEn: 'Biyem-Assi G+2 Rental Building',
      typology: 'R+1 à R+3',
      style: 'Urbain locatif',
      status: 'publie',
      badges: ['validation ONIGC', 'validation ONAC', 'Rentabilité locative'],
      surfaceHabitable: 360,
      surfaceAnnexe: 45,
      length: 18,
      width: 12,
      plotMinLength: 23,
      plotMinWidth: 16,
      bedrooms: 12,
      suites: 0,
      bathrooms: 6,
      parking: 4,
      roofType: 'Dalle accessible + étanchéité',
      constructiveSystem: 'Parpaing / Béton armé',
      bioclimaticOptions: ['ventilation', 'debords'],
      foundationType: 'Semelles isolées & longrines',
      mainImage: 'assets/plans/plan-biyemassi-r2.jpg',
      gallery3d: ['assets/plans/plan-biyemassi-r2.jpg'],
      blueprintFiles: ['BiyemAssi_R2_Coupes.pdf'],
      deliverables: {
        pdf: 'MD-IMM-360_Archi.pdf',
        dwg: 'MD-IMM-360_BA.dwg',
        rsa: 'MD-IMM-360_RSA_R2.pdf',
        dqe: 'MD-IMM-360_DQE_FCFA.xlsx',
      },
      onigcValidated: true,
      onacValidated: true,
      engineerId: 'eng-3',
      norms: ['Eurocodes 2 & 8', 'CCTG', 'Normes CEMAC'],
      qrCodeId: 'SIDI-QR-2026-0360',
      priceFullPack: 260000,
      priceCalcOnly: 95000,
      dqeQuantities: { cementBags: 860, steelKg: 7900, blocksCount: 11200, timberM3: 6.0 },
      flexOptions: buildDefaultFlexOptions({
        redistribution: 20000,
        fondation: 25000,
        facade: 20000,
        vues3d: 15000,
      }),
      popularRank: 3,
      frontMeta: {
        dominantMaterial: { fr: 'Parpaing / Béton armé', en: 'Concrete Blocks / RC' },
        materials: ['parpaing'],
        pack: { fr: 'Archi + Béton armé + MEP + DQE', en: 'Arch + RC Structure + MEP + BOQ' },
        compliance: {
          fr: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocode 2 · Sécurité incendie & permis de construire R+2`,
          en: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocode 2 · Fire Safety & G+2 Building Permit Ready`,
        },
        bioclimaticNote: {
          fr: 'Loggias en retrait de 1,40 m limitant l’échauffement solaire, claustras décoratifs sur cage d’escalier pour éclairage et ventilation naturelle des paliers.',
          en: '1.40 m recessed loggias reducing solar gain, perforated breeze-block stairwell for natural daylight and airflow.',
        },
        deliverables: {
          fr: [
            '6 appartements T3 optimisés pour rentabilité locative (2 par niveau)',
            'Dossier complet béton armé (semelles, poteaux, poutres, planchers poutrelles)',
            'Plans réseaux fluides (colonnes montantes eau/élec) + DQE phasé par niveau',
          ],
          en: [
            '6 optimized 2-bedroom rental apartments (2 per floor)',
            'Full reinforced concrete dossier (footings, columns, beams, ribbed slabs)',
            'Riser plumbing/electrical plans + floor-by-floor phased BOQ',
          ],
        },
        rooms: {
          fr: ['6 Appartements (2 ch. + séjour chacun)', 'Cage d’escalier ventilée centrale', 'Local technique & compteurs RDC'],
          en: ['6 Apartments (2 bed + living each)', 'Central ventilated stairwell', 'Ground utility & meter room'],
        },
      },
    },
    {
      id: 'MD-KRI-095',
      name: 'Résidence Kribi Bois & Bambou',
      nameEn: 'Kribi Timber & Bamboo Residence',
      typology: 'Plain-pied',
      style: 'Éco-côtier',
      status: 'publie',
      badges: ['validation ONIGC', 'validation ONAC', 'Bois local & Bambou'],
      surfaceHabitable: 95,
      surfaceAnnexe: 22,
      length: 13,
      width: 9,
      plotMinLength: 17,
      plotMinWidth: 13,
      bedrooms: 2,
      suites: 1,
      bathrooms: 2,
      parking: 1,
      roofType: 'Toiture débordante ventilée',
      constructiveSystem: 'Bois / Bambou',
      bioclimaticOptions: ['ventilation', 'debords', 'eau'],
      foundationType: 'Plots béton & soubassement pierre',
      mainImage: 'assets/plans/plan-kribi-bois.jpg',
      gallery3d: ['assets/plans/plan-kribi-bois.jpg'],
      blueprintFiles: ['Kribi_Bois_Elevation.pdf'],
      deliverables: {
        pdf: 'MD-KRI-095_Archi.pdf',
        dwg: 'MD-KRI-095_Charpente.dwg',
        rsa: 'MD-KRI-095_Eurocode5.pdf',
        dqe: 'MD-KRI-095_DQE_FCFA.xlsx',
      },
      onigcValidated: true,
      onacValidated: true,
      engineerId: 'eng-2',
      norms: ['Eurocode 5', 'Normes CEMAC'],
      qrCodeId: 'SIDI-QR-2026-0095',
      priceFullPack: 85000,
      priceCalcOnly: 35000,
      dqeQuantities: { cementBags: 95, steelKg: 620, blocksCount: 1100, timberM3: 14.0 },
      flexOptions: buildDefaultFlexOptions(),
      popularRank: 4,
      frontMeta: {
        dominantMaterial: { fr: 'Bois local & Bambou', en: 'Local Timber & Bamboo' },
        materials: ['bois-bambou', 'ventilation'],
        pack: { fr: 'Plans archi + Charpente + DQE', en: 'Arch + Timber Frame + BOQ' },
        compliance: {
          fr: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocode 5 (Structures Bois) · Zone côtière CEMAC`,
          en: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocode 5 (Timber) · CEMAC Coastal Zone`,
        },
        bioclimaticNote: {
          fr: 'Soubassement surélevé en pierre de taille contre l’humidité côtière, bardage bois traité autoclave (Azobé/Moabi) et claustras en bambou pour brise marine permanente.',
          en: 'Raised cut-stone plinth against coastal humidity, treated Azobé/Moabi timber cladding, and bamboo screens for constant sea breeze.',
        },
        deliverables: {
          fr: [
            'Plans architecturaux complets + détails assemblages bois/bambou',
            'Note de calcul charpente et soubassement maçonné',
            'DQE optimisé filière bois locale en FCFA',
          ],
          en: [
            'Full architectural plans + timber/bamboo joinery details',
            'Roof truss & masonry plinth calculation note',
            'Local timber-optimized BOQ (DQE) in FCFA',
          ],
        },
        rooms: {
          fr: ['Salon ouvert sur deck 28 m²', 'Cuisine américaine', '2 Chambres ventilées', 'Grande galerie ombragée 22 m²'],
          en: ['Open living onto deck 28 m²', 'Open-plan kitchen', '2 Ventilated bedrooms', 'Shaded veranda gallery 22 m²'],
        },
      },
    },
    {
      id: 'MD-ECO-068',
      name: 'Éco-Foyer Soa Compact',
      nameEn: 'Soa Compact Eco-Home',
      typology: 'Économique',
      style: 'Compact évolutif',
      status: 'publie',
      badges: ['validation ONIGC', 'BTC économique'],
      surfaceHabitable: 68,
      surfaceAnnexe: 12,
      length: 10,
      width: 8,
      plotMinLength: 14,
      plotMinWidth: 12,
      bedrooms: 2,
      suites: 0,
      bathrooms: 1,
      parking: 1,
      roofType: 'Toiture 2 pentes lanterneau',
      constructiveSystem: 'BTC',
      bioclimaticOptions: ['ventilation', 'debords', 'inertie'],
      foundationType: 'Semelles filantes économiques',
      mainImage: 'assets/plans/plan-soa-eco.svg',
      gallery3d: ['assets/plans/plan-soa-eco.svg'],
      blueprintFiles: ['Soa_Eco_RDC.pdf'],
      deliverables: {
        pdf: 'MD-ECO-068_Archi.pdf',
        dwg: 'MD-ECO-068_Plans.dwg',
        rsa: 'MD-ECO-068_Note_Structure.pdf',
        dqe: 'MD-ECO-068_DQE_FCFA.xlsx',
      },
      onigcValidated: true,
      onacValidated: false,
      engineerId: 'eng-1',
      norms: ['Normes CEMAC', 'DTU 20.1'],
      qrCodeId: 'SIDI-QR-2026-0068',
      priceFullPack: 45000,
      priceCalcOnly: 20000,
      dqeQuantities: { cementBags: 130, steelKg: 780, blocksCount: 2800, timberM3: 3.1 },
      flexOptions: buildDefaultFlexOptions({
        redistribution: 10000,
        fondation: 15000,
        facade: 10000,
        vues3d: 5000,
      }),
      popularRank: 5,
      frontMeta: {
        dominantMaterial: { fr: 'BTC & Bois local', en: 'CEB & Local Timber' },
        materials: ['btc', 'bois-bambou', 'ventilation'],
        pack: { fr: 'Plans archi + Structure + DQE', en: 'Arch Plans + Structure + BOQ' },
        compliance: {
          fr: `${MODULE_NAMES.onigcValidation} · Normes CEMAC · Idéal primo-accédants & lots 150–250 m²`,
          en: `${MODULE_NAMES.onigcValidation} · CEMAC Standards · Ideal for 150–250 m² starter plots`,
        },
        bioclimaticNote: {
          fr: 'Conception évolutive à coût maîtrisé : mur porteur en BTC stabilisé à 6 %, toiture double pente ventilée sous faîtage pour évacuer l’air chaud.',
          en: 'Cost-controlled expandable design: 6% stabilized CEB load-bearing walls and ventilated ridge roof to vent hot air.',
        },
        deliverables: {
          fr: [
            'Plans d’architecture complets prêts pour dépôt en mairie',
            'Détails de mise en œuvre BTC & fondations économiques',
            'DQE détaillé poste par poste (quantités exactes de ciment, terre, fer)',
          ],
          en: [
            'Permit-ready architectural drawings for municipal filing',
            'CEB walling & cost-effective foundation execution details',
            'Itemized BOQ (exact bags of cement, earth blocks, rebar)',
          ],
        },
        rooms: {
          fr: ['Séjour / repas 22 m²', 'Cuisine fonctionnelle 8 m²', '2 Chambres 11 m²', 'Salle d’eau + porche d’entrée'],
          en: ['Living / dining 22 m²', 'Functional kitchen 8 m²', '2 Bedrooms 11 m²', 'Bathroom + entry porch'],
        },
      },
    },
    {
      id: 'MD-DPX-165',
      name: 'Villa Nyalla R+1 Patio',
      nameEn: 'Nyalla G+1 Courtyard Villa',
      typology: 'Duplex',
      style: 'Contemporain patio',
      status: 'publie',
      badges: ['validation ONIGC', 'validation ONAC', 'Patio bioclimatique'],
      surfaceHabitable: 165,
      surfaceAnnexe: 26,
      length: 14,
      width: 11,
      plotMinLength: 18,
      plotMinWidth: 15,
      bedrooms: 3,
      suites: 1,
      bathrooms: 3,
      parking: 2,
      roofType: 'Toiture terrasse & pergola',
      constructiveSystem: 'Parpaing / Béton armé',
      bioclimaticOptions: ['ventilation', 'inertie', 'debords'],
      foundationType: 'Semelles isolées béton armé',
      mainImage: 'assets/plans/plan-nyalla-patio.jpg',
      gallery3d: ['assets/plans/plan-nyalla-patio.jpg'],
      blueprintFiles: ['Nyalla_Patio_RDC_R1.pdf'],
      deliverables: {
        pdf: 'MD-DPX-165_Archi.pdf',
        dwg: 'MD-DPX-165_Plans.dwg',
        rsa: 'MD-DPX-165_Note_Calcul.pdf',
        dqe: 'MD-DPX-165_DQE_FCFA.xlsx',
      },
      onigcValidated: true,
      onacValidated: true,
      engineerId: 'eng-3',
      norms: ['Eurocodes 2 & 8', 'Normes CEMAC'],
      qrCodeId: 'SIDI-QR-2026-0165',
      priceFullPack: 140000,
      priceCalcOnly: 55000,
      dqeQuantities: { cementBags: 350, steelKg: 2900, blocksCount: 5400, timberM3: 2.8 },
      flexOptions: buildDefaultFlexOptions(),
      popularRank: 6,
      frontMeta: {
        dominantMaterial: { fr: 'Parpaing / Béton & Patio', en: 'Concrete / RC & Patio' },
        materials: ['parpaing', 'ventilation'],
        pack: { fr: 'Plans archi + Structure + DQE', en: 'Arch Plans + Structure + BOQ' },
        compliance: {
          fr: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocode 2 · Adapté climat chaud-humide littoral (Douala)`,
          en: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocode 2 · Tuned for Douala Humid Coastal Climate`,
        },
        bioclimaticNote: {
          fr: 'Patio central végétalisé agissant comme puits de fraîcheur et éclairage zénithal, pergola filtrante et menuiseries à lames orientables.',
          en: 'Planted central courtyard acting as a cooling well and daylight shaft, shaded pergola, and louvered windows.',
        },
        deliverables: {
          fr: [
            'Plans RDC + Étage + Coupes sur patio + Façades',
            'Plans de ferraillage complets & notes de calcul béton armé',
            'DQE complet en FCFA avec estimation main-d’œuvre',
          ],
          en: [
            'Ground + 1st floor + courtyard sections + elevations',
            'Full rebar schedule & reinforced concrete calculation notes',
            'Complete FCFA BOQ including labor estimates',
          ],
        },
        rooms: {
          fr: ['Séjour ouvert sur patio 36 m²', 'Cuisine + arrière-cuisine', '3 Chambres dont suite R+1', 'Terrasse pergola 20 m²'],
          en: ['Living open to patio 36 m²', 'Kitchen + scullery', '3 Bedrooms incl. upstairs suite', 'Pergola terrace 20 m²'],
        },
      },
    },
    {
      id: 'MD-IMM-520',
      name: 'Immeuble Bonapriso R+3 Mixte',
      nameEn: 'Bonapriso G+3 Mixed-Use Building',
      typology: 'R+1 à R+3',
      style: 'Urbain mixte',
      status: 'publie',
      badges: ['validation ONIGC', 'validation ONAC', 'ERP & Habitation'],
      surfaceHabitable: 520,
      surfaceAnnexe: 60,
      length: 20,
      width: 14,
      plotMinLength: 25,
      plotMinWidth: 18,
      bedrooms: 18,
      suites: 6,
      bathrooms: 12,
      parking: 6,
      roofType: 'Toiture technique solaire + cuves',
      constructiveSystem: 'Parpaing / Béton armé',
      bioclimaticOptions: ['ventilation', 'debords'],
      foundationType: 'Radier général (zone hydromorphe)',
      mainImage: 'assets/plans/plan-bonapriso-r3.jpg',
      gallery3d: ['assets/plans/plan-bonapriso-r3.jpg'],
      blueprintFiles: ['Bonapriso_R3_Facades.pdf'],
      deliverables: {
        pdf: 'MD-IMM-520_Archi.pdf',
        dwg: 'MD-IMM-520_BA.dwg',
        rsa: 'MD-IMM-520_RSA_R3.pdf',
        dqe: 'MD-IMM-520_DQE_FCFA.xlsx',
      },
      onigcValidated: true,
      onacValidated: true,
      engineerId: 'eng-3',
      norms: ['Eurocodes 2 & 8', 'CCTG', 'Normes CEMAC'],
      qrCodeId: 'SIDI-QR-2026-0520',
      priceFullPack: 340000,
      priceCalcOnly: 125000,
      dqeQuantities: { cementBags: 1320, steelKg: 12400, blocksCount: 16500, timberM3: 8.5 },
      flexOptions: buildDefaultFlexOptions({
        redistribution: 25000,
        fondation: 35000,
        facade: 25000,
        vues3d: 20000,
      }),
      popularRank: 7,
      frontMeta: {
        dominantMaterial: { fr: 'Béton armé & Ailettes solaires', en: 'RC & Solar Fins' },
        materials: ['parpaing', 'ventilation'],
        pack: { fr: 'Archi + BA + MEP + SSI + DQE', en: 'Arch + RC + MEP + Fire + BOQ' },
        compliance: {
          fr: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocodes 2 & 8 · ERP RDC + Habitation R+1 à R+3`,
          en: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation} · Eurocodes 2 & 8 · Commercial Ground + G+1..G+3`,
        },
        bioclimaticNote: {
          fr: 'Arcades commerciales ombragées au RDC, ailettes brise-soleil verticales en façade, toiture technique pré-équipée solaire photovoltaïque et réserve d’eau.',
          en: 'Shaded ground-floor retail arcades, vertical solar-shading fins, and utility roof prepped for PV solar and water storage.',
        },
        deliverables: {
          fr: [
            'RDC commercial (2 boutiques / bureaux) + 6 grands appartements T4 aux étages',
            'Dossier béton armé complet + notice sécurité incendie (SSI)',
            'Plans fluides complets & DQE bancable pour financement bancaire',
          ],
          en: [
            'Commercial ground floor (2 units) + 6 spacious 3-bed apartments above',
            'Full RC engineering package + fire safety notice',
            'Full MEP drawings & bankable BOQ for project financing',
          ],
        },
        rooms: {
          fr: ['2 Locaux commerciaux RDC (110 m²)', '6 Appartements T4 (R+1 à R+3)', 'Toiture technique solaire + cuves'],
          en: ['2 Ground retail/office units (110 m²)', '6 Three-bed apartments (G+1 to G+3)', 'Solar & water-tank service roof'],
        },
      },
    },
    {
      id: 'MD-NGD-082',
      name: 'Pavillon Ngaoundéré Pierre & BTC',
      nameEn: 'Ngaoundéré Stone & CEB Pavilion',
      typology: 'Économique',
      style: 'Hauts Plateaux',
      status: 'publie',
      badges: ['validation ONIGC', 'Pierre de taille'],
      surfaceHabitable: 82,
      surfaceAnnexe: 16,
      length: 11,
      width: 9,
      plotMinLength: 15,
      plotMinWidth: 13,
      bedrooms: 1,
      suites: 1,
      bathrooms: 1,
      parking: 1,
      roofType: 'Charpente bois apparente',
      constructiveSystem: 'Pierre de taille',
      bioclimaticOptions: ['inertie', 'debords'],
      foundationType: 'Soubassement pierre de taille',
      mainImage: 'assets/plans/plan-ngaoundere-pierre.jpg',
      gallery3d: ['assets/plans/plan-ngaoundere-pierre.jpg'],
      blueprintFiles: ['Ngaoundere_Pavillon_Plan.pdf'],
      deliverables: {
        pdf: 'MD-NGD-082_Archi.pdf',
        dwg: '',
        rsa: 'MD-NGD-082_Structure.pdf',
        dqe: 'MD-NGD-082_DQE.xlsx',
      },
      onigcValidated: true,
      onacValidated: false,
      engineerId: 'eng-2',
      norms: ['Eurocode 5', 'Normes CEMAC'],
      qrCodeId: 'SIDI-QR-2026-0082',
      priceFullPack: 60000,
      priceCalcOnly: 25000,
      dqeQuantities: { cementBags: 145, steelKg: 900, blocksCount: 2400, timberM3: 5.8 },
      flexOptions: buildDefaultFlexOptions(),
      popularRank: 8,
      frontMeta: {
        dominantMaterial: { fr: 'Pierre de taille & BTC', en: 'Cut Stone & CEB' },
        materials: ['btc', 'bois-bambou', 'ventilation'],
        pack: { fr: 'Plans archi + Structure + DQE', en: 'Arch Plans + Structure + BOQ' },
        compliance: {
          fr: `${MODULE_NAMES.onigcValidation} · Normes CEMAC · Adapté hauts plateaux (Adamaoua / Ouest)`,
          en: `${MODULE_NAMES.onigcValidation} · CEMAC Standards · Adapted for Highlands (Adamawa / West)`,
        },
        bioclimaticNote: {
          fr: 'Soubassement en pierre de taille locale et murs épais en BTC régulant les amplitudes thermiques jour/nuit des hauts plateaux, avec charpente bois apparente.',
          en: 'Local cut-stone plinth and thick CEB walls buffering day/night temperature swings in highland climates, with exposed timber trusses.',
        },
        deliverables: {
          fr: [
            'Plans d’architecture (extensible facilement vers 3 chambres)',
            'Détails constructifs pierre de taille / BTC & charpente bois',
            'DQE optimisé ressources locales en FCFA',
          ],
          en: [
            'Architectural drawings (easily expandable to 3 bedrooms)',
            'Cut-stone / CEB walling & timber truss construction details',
            'Local-resource BOQ (DQE) in FCFA',
          ],
        },
        rooms: {
          fr: ['Grand séjour + poêle/cheminée 26 m²', 'Cuisine + terrasse couverte', '1 Grande chambre + bureau évolutif'],
          en: ['Large living area 26 m²', 'Kitchen + covered veranda', '1 Master bedroom + convertible study'],
        },
      },
    },
  ];

  /* ==================== 4. MAPPING FRONT / FABRIQUE PROJET ==================== */
  function mapTypologyToFront(typology) {
    const t = String(typology || '').toLowerCase();
    if (t.includes('duplex')) return 'duplex';
    if (t.includes('r+') || t.includes('immeuble')) return 'immeuble';
    if (t.includes('éco') || t.includes('eco')) return 'economique';
    return 'plain-pied';
  }

  function deriveMaterialsTags(proj) {
    const tags = new Set();
    const sys = String(proj.constructiveSystem || '').toLowerCase();
    if (sys.includes('btc') || sys.includes('pierre')) tags.add('btc');
    if (sys.includes('parpaing') || sys.includes('béton') || sys.includes('beton')) tags.add('parpaing');
    if (sys.includes('bois') || sys.includes('bambou')) tags.add('bois-bambou');
    if ((proj.bioclimaticOptions || []).includes('ventilation')) tags.add('ventilation');
    if (tags.size === 0) tags.add('btc');
    return Array.from(tags);
  }

  function getValidationBadgeLabel(proj, lang) {
    const isEn = lang === 'en';
    const hasOnigc = Boolean(proj.onigcValidated);
    const hasOnac = Boolean(proj.onacValidated);
    if (hasOnigc && hasOnac) {
      return `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation}`;
    }
    if (hasOnigc) {
      return `${MODULE_NAMES.onigcValidation} / CEMAC`;
    }
    if (hasOnac) {
      return MODULE_NAMES.onacValidation;
    }
    return isEn
      ? `Pending ${MODULE_NAMES.onigcValidation} / ${MODULE_NAMES.onacValidation}`
      : `En attente ${MODULE_NAMES.onigcValidation} / ${MODULE_NAMES.onacValidation}`;
  }

  function projectToFront(proj) {
    const meta = proj.frontMeta || {};
    const normsText = (proj.norms || []).join(' · ') || 'Normes CEMAC';
    const bioclimList = (proj.bioclimaticOptions || [])
      .map((id) => {
        const found = BIOCLIMATIC_CHOICES.find((b) => b.id === id);
        return found ? found.fr.toLowerCase() : id;
      })
      .join(', ');

    return {
      id: proj.id,
      title: {
        fr: proj.name,
        en: proj.nameEn || proj.name,
      },
      typology: mapTypologyToFront(proj.typology),
      surface: proj.surfaceHabitable,
      length: proj.length,
      width: proj.width,
      bedrooms: proj.bedrooms,
      dominantMaterial: meta.dominantMaterial || {
        fr: proj.constructiveSystem,
        en: proj.constructiveSystem,
      },
      materials:
        Array.isArray(meta.materials) && meta.materials.length > 0
          ? meta.materials
          : deriveMaterialsTags(proj),
      price: proj.priceFullPack,
      priceArchiOnly: proj.priceArchiOnly || 0,
      priceCalcOnly: proj.priceCalcOnly || 0,
      gamme: proj.gamme || pricingConfig.classifyPlanGamme(proj),
      pack: meta.pack || {
        fr: 'Plans archi + Structure + DQE',
        en: 'Arch Plans + Structure + BOQ',
      },
      image: proj.mainImage || DEFAULT_MAIN_IMAGE,
      imagePosition: proj.mainImagePosition || '50% 50%',
      popularRank: proj.popularRank || 50,
      onigcValidated: Boolean(proj.onigcValidated),
      onacValidated: Boolean(proj.onacValidated),
      qrCodeId: proj.qrCodeId,
      compliance: meta.compliance || {
        fr: `${getValidationBadgeLabel(proj, 'fr')} · ${normsText}`,
        en: `${getValidationBadgeLabel(proj, 'en')} · ${normsText}`,
      },
      bioclimaticNote: meta.bioclimaticNote || {
        fr: `Système constructif ${proj.constructiveSystem} (${proj.foundationType || 'fondations adaptées'})${bioclimList ? ' avec ' + bioclimList : ''}.`,
        en: `${proj.constructiveSystem} structural system (${proj.foundationType || 'engineered foundations'})${bioclimList ? ' featuring ' + bioclimList : ''}.`,
      },
      deliverables: meta.deliverables || {
        fr: [
          `Plans d’architecture cotés (PDF) : ${proj.deliverables?.pdf || 'Inclus dans le dossier'}`,
          `Plans CAO modifiables (DWG) : ${proj.deliverables?.dwg || 'Sur demande / pack complet'}`,
          `Note de calcul structurel : ${proj.deliverables?.rsa || 'Conforme ' + normsText}`,
          `DQE FCFA complet (${proj.dqeQuantities?.cementBags || 0} sacs ciment, ${proj.dqeQuantities?.steelKg || 0} kg acier)`,
        ],
        en: [
          `Dimensioned architectural plans (PDF): ${proj.deliverables?.pdf || 'Included'}`,
          `Editable CAD drawings (DWG): ${proj.deliverables?.dwg || 'Included in full pack'}`,
          `Structural calculation note: ${proj.deliverables?.rsa || normsText}`,
          `Full FCFA BOQ (${proj.dqeQuantities?.cementBags || 0} cement bags, ${proj.dqeQuantities?.steelKg || 0} kg steel)`,
        ],
      },
      rooms: meta.rooms || {
        fr: [
          `Surface habitable ${proj.surfaceHabitable} m² (+ ${proj.surfaceAnnexe || 0} m² annexes)`,
          `${proj.bedrooms} chambre(s)${proj.suites ? ' dont ' + proj.suites + ' suite(s)' : ''}`,
          `${proj.bathrooms || 1} salle(s) d’eau · ${proj.parking || 1} place(s) parking`,
        ],
        en: [
          `Living area ${proj.surfaceHabitable} m² (+ ${proj.surfaceAnnexe || 0} m² annex)`,
          `${proj.bedrooms} bedroom(s)${proj.suites ? ' incl. ' + proj.suites + ' suite(s)' : ''}`,
          `${proj.bathrooms || 1} bathroom(s) · ${proj.parking || 1} parking bay(s)`,
        ],
      },
    };
  }

  function createBlankProject(count) {
    const num = String(120 + (Number(count) || 0)).padStart(3, '0');
    return {
      id: `MD-NEW-${num}`,
      name: 'Nouvelle Villa Bioclimatique',
      typology: 'Plain-pied',
      style: 'Bioclimatique contemporain',
      status: 'brouillon',
      badges: ['BTC locale'],
      surfaceHabitable: 110,
      surfaceAnnexe: 20,
      length: 13,
      width: 9,
      plotMinLength: 17,
      plotMinWidth: 13,
      bedrooms: 3,
      suites: 1,
      bathrooms: 2,
      parking: 1,
      roofType: 'Toiture 2 pentes ventilée',
      constructiveSystem: 'BTC',
      bioclimaticOptions: ['ventilation', 'debords'],
      foundationType: FOUNDATION_TYPES[0],
      mainImage: DEFAULT_MAIN_IMAGE,
      mainImagePosition: '50% 50%',
      gallery3d: [],
      blueprintFiles: [],
      deliverables: { pdf: '', dwg: '', rsa: '', dqe: '' },
      onigcValidated: false,
      onacValidated: false,
      engineerId: ENGINEERS_ONIGC[0].id,
      norms: ['Normes CEMAC'],
      qrCodeId: `SIDI-QR-2026-0${num}`,
      priceFullPack: PACK_PRICING_DEFAULTS.defaultFullPack,
      priceArchiOnly: PACK_PRICING_DEFAULTS.defaultArchiOnly,
      priceCalcOnly: PACK_PRICING_DEFAULTS.defaultCalcOnly,
      dqeQuantities: { cementBags: 190, steelKg: 1300, blocksCount: 3900, timberM3: 4.0 },
      flexOptions: buildDefaultFlexOptions(),
    };
  }

  /* ==================== 5. DONNÉES INITIALES COMMANDES / COMPTES / LEADS ==================== */
  const SEED_ORDERS = [
    {
      id: 'CMD-2026-841',
      date: '29/11/2026',
      client: 'M. Rodrigue Mbarga',
      email: 'r.mbarga@example.cm',
      phone: '+237 677 12 34 56',
      city: 'Yaoundé (Simbock)',
      planId: 'MD-BTC-115',
      planName: 'Villa Mfoundi BTC',
      flexOptions: [
        `Adaptation au sol / fondation (${formatDualPriceText(20000, { prefix: '+' })})`,
        `Vues 3D supplémentaires (${formatDualPriceText(10000, { prefix: '+' })})`,
      ],
      note: 'Terrain en pente légère 8 %, prévoir fosse biofil.',
      amount: 130000,
      payment: 'MTN MoMo',
      status: 'En modification',
      engineer: ENGINEERS_ONIGC[0].name,
    },
    {
      id: 'CMD-2026-840',
      date: '28/11/2026',
      client: 'SCI Horizon Cameroun',
      email: 'direction@sci-horizon.cm',
      phone: '+237 699 88 21 04',
      city: 'Douala (Bonamoussadi)',
      planId: 'MD-IMM-360',
      planName: 'Immeuble Biyem-Assi R+2 Locatif',
      flexOptions: [`Redistribution intérieure (${formatDualPriceText(20000, { prefix: '+' })})`],
      note: 'Transformation RDC en 2 studios + 1 local commercial.',
      amount: 280000,
      payment: 'Virement bancaire',
      status: 'Payé',
      engineer: ENGINEERS_ONIGC[2].name,
    },
    {
      id: 'CMD-2026-838',
      date: '26/11/2026',
      client: 'Mme Mireille Ndongo',
      email: 'm.ndongo@example.cm',
      phone: '+237 691 45 09 12',
      city: 'Kribi (Mpalla)',
      planId: 'MD-KRI-095',
      planName: 'Résidence Kribi Bois & Bambou',
      flexOptions: [],
      note: 'Pack standard prêt pour dépôt mairie.',
      amount: 85000,
      payment: 'Orange Money',
      status: 'Livré',
      engineer: ENGINEERS_ONIGC[1].name,
    },
    {
      id: 'CMD-2026-835',
      date: '24/11/2026',
      client: 'M. Samuel Tchatchoua (Diaspora)',
      email: 's.tchatchoua@example.fr',
      phone: '+33 6 12 34 56 78',
      city: 'Bafoussam',
      planId: 'MD-DPX-210',
      planName: 'Duplex Bastos Bioclimatique',
      flexOptions: [
        `Modification de façade (${formatDualPriceText(15000, { prefix: '+' })})`,
        `Adaptation au sol / fondation (${formatDualPriceText(20000, { prefix: '+' })})`,
      ],
      note: 'Orientation façade Sud-Est.',
      amount: 210000,
      payment: 'Carte Visa',
      status: 'En modification',
      engineer: ENGINEERS_ONIGC[2].name,
    },
    {
      id: 'CMD-2026-831',
      date: '21/11/2026',
      client: 'Coopérative Habitat Soa',
      email: 'contact@habitat-soa.cm',
      phone: '+237 675 30 11 90',
      city: 'Soa',
      planId: 'MD-ECO-068',
      planName: 'Éco-Foyer Soa Compact',
      flexOptions: [`Redistribution intérieure (${formatDualPriceText(10000, { prefix: '+' })})`],
      note: 'Version duplicable sur lotissement 10 parcelles.',
      amount: 55000,
      payment: 'MTN MoMo',
      status: 'Livré',
      engineer: ENGINEERS_ONIGC[0].name,
    },
  ];

  const SEED_USERS = [
    { id: 'USR-101', name: 'SCI Horizon Cameroun', role: 'Promoteur B2B', plan: `Pack Promoteur (${formatDualPriceText(getTierPrice('promoteur'), { suffix: '/mois' })})`, city: 'Douala', status: 'Actif', ordersCount: 4 },
    { id: 'USR-102', name: 'ETS Bâtir Durable', role: 'Artisan / PME BTP', plan: `Pack Artisan (${formatDualPriceText(getTierPrice('artisan'), { suffix: '/mois' })})`, city: 'Yaoundé', status: 'Actif', ordersCount: 7 },
    { id: 'USR-103', name: 'Commune de Soa — Service Technique', role: 'Collectivité / Mairie', plan: 'Partenariat Collectivité', city: 'Soa', status: 'Actif', ordersCount: 2 },
    { id: 'USR-104', name: ENGINEERS_ONIGC[0].name, role: `Ingénieur ${MODULE_NAMES.onigcValidation}`, plan: `Accès ${MODULE_NAMES.onigcValidation}`, city: 'Yaoundé', status: 'Actif', ordersCount: 19 },
    { id: 'USR-105', name: 'M. Samuel Tchatchoua', role: 'Client Diaspora', plan: 'Client Standard', city: 'Bafoussam / Paris', status: 'Actif', ordersCount: 1 },
  ];

  const SEED_LEADS = [
    {
      id: 'LEAD-2026-01',
      tier: 'Partenariat Collectivités & B2B',
      name: 'M. Alain Essomba',
      organization: 'Mairie de Yaoundé 5e — Urbanisme',
      email: 'urbanisme@yde5.cm',
      phone: '+237 699 10 20 30',
      city: 'Yaoundé',
      message: `Souhaite une démonstration du ${MODULE_NAMES.municipalityVerifier} et de la bibliothèque de plans communaux.`,
      status: 'Nouveau',
    },
  ];

  function getPublishedSeedFrontPlans() {
    return SEED_PROJECTS.filter((p) => p.status === 'publie').map(projectToFront);
  }

  return {
    DEFAULT_MAIN_IMAGE,
    TYPOLOGIES,
    MATERIAL_TAGS,
    BIOCLIMATIC_CHOICES,
    NORMS_CHOICES,
    CONSTRUCTIVE_SYSTEMS,
    FOUNDATION_TYPES,
    DELIVERABLE_LABELS,
    CAO_FORMAT_OPTIONS,
    ORDER_STATUSES,
    LEAD_STATUSES,
    MUNICIPALITY_VERDICTS,
    STAFF_STATUSES,
    STAFF_ROLES,
    getStaffRoleMeta,
    ENGINEERS_ONIGC,
    SEED_PROJECTS,
    SEED_ORDERS,
    SEED_USERS,
    SEED_LEADS,
    mapTypologyToFront,
    deriveMaterialsTags,
    getValidationBadgeLabel,
    projectToFront,
    createBlankProject,
    getPublishedSeedFrontPlans,
  };
});
