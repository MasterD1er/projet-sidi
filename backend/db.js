/**
 * SIDI-CAM — Couche Base de Données SQLite (node:sqlite natif)
 * Source de vérité unique pour le Front-Office et le Back-Office
 * Master Design SARL — Yaoundé, Cameroun
 */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const auth = require('./auth');

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = process.env.SIDICAM_DATA_DIR || path.join(ROOT_DIR, 'data');
const UPLOADS_ROOT = process.env.SIDICAM_UPLOADS_DIR || path.join(ROOT_DIR, 'uploads');
const UPLOADS_PUBLIC_DIR = path.join(UPLOADS_ROOT, 'public');
const UPLOADS_DELIVERABLES_DIR = path.join(UPLOADS_ROOT, 'deliverables');
const DB_PATH = process.env.SIDICAM_DB_PATH || path.join(DATA_DIR, 'sidicam.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_PUBLIC_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DELIVERABLES_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

const ENGINEERS_ONIGC = [
  { id: 'eng-1', name: 'Ing. Jean-Marc Etoundi', reg: 'ONIGC N° 0412-GC', specialty: 'Structures Béton & BTC' },
  { id: 'eng-2', name: 'Ing. Clarisse Ngo Bilong', reg: 'ONIGC N° 0589-ST', specialty: 'Bioclimatisme & Bois' },
  { id: 'eng-3', name: 'Ing. Patrick Kouam Fotso', reg: 'ONIGC N° 0724-GC', specialty: 'Immeubles R+2 / R+5' },
  { id: 'arch-1', name: 'Arch. Samuel Ndi', reg: 'ONAC N° 0218-AR', specialty: 'Architecture Bioclimatique' },
];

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

const SEED_PROJECTS = [
  {
    id: 'MD-BTC-115',
    name: 'Villa Mfoundi BTC',
    nameEn: 'Mfoundi CEB Villa',
    typology: 'Plain-pied',
    style: 'Bioclimatique contemporain',
    status: 'publie',
    badges: ['Validé ONIGC', 'BTC & Bois local'],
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
    engineerId: 'eng-1',
    norms: ['Eurocodes 2 & 8', 'Normes CEMAC', 'DTU 20.1'],
    qrCodeId: 'SIDI-QR-2026-0115',
    priceFullPack: 100000,
    priceCalcOnly: 40000,
    dqeQuantities: { cementBags: 210, steelKg: 1450, blocksCount: 4200, timberM3: 4.5 },
    flexOptions: {
      redistribution: { active: true, price: 15000, label: 'Redistribution intérieure' },
      fondation: { active: true, price: 20000, label: 'Adaptation au sol / fondation' },
      facade: { active: true, price: 15000, label: 'Modification de façade' },
      vues3d: { active: true, price: 10000, label: 'Vues 3D supplémentaires' },
    },
    popularRank: 1,
    frontMeta: {
      dominantMaterial: { fr: 'BTC & Bois local', en: 'CEB & Local Timber' },
      materials: ['btc', 'ventilation'],
      pack: { fr: 'Plans archi + Structure + DQE', en: 'Arch Plans + Structure + BOQ' },
      compliance: {
        fr: 'Validé ONIGC · Eurocodes 2 & 8 · Normes CEMAC climat chaud-humide',
        en: 'ONIGC Validated · Eurocodes 2 & 8 · CEMAC Tropical Standards',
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
    badges: ['Validé ONIGC', 'Ventilation naturelle'],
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
    engineerId: 'eng-3',
    norms: ['Eurocodes 2 & 8', 'Normes CEMAC'],
    qrCodeId: 'SIDI-QR-2026-0210',
    priceFullPack: 175000,
    priceCalcOnly: 65000,
    dqeQuantities: { cementBags: 440, steelKg: 3800, blocksCount: 6800, timberM3: 3.2 },
    flexOptions: {
      redistribution: { active: true, price: 15000, label: 'Redistribution intérieure' },
      fondation: { active: true, price: 20000, label: 'Adaptation au sol / fondation' },
      facade: { active: true, price: 15000, label: 'Modification de façade' },
      vues3d: { active: true, price: 10000, label: 'Vues 3D supplémentaires' },
    },
    popularRank: 2,
    frontMeta: {
      dominantMaterial: { fr: 'BTC / Béton & Brise-soleil', en: 'CEB / RC & Louvers' },
      materials: ['btc', 'parpaing', 'ventilation'],
      pack: { fr: 'Plans archi + Structure + MEP + DQE', en: 'Arch + Structure + MEP + BOQ' },
      compliance: {
        fr: 'Validé ONIGC · Eurocode 2 · Conforme règlement urbanisme Yaoundé',
        en: 'ONIGC Validated · Eurocode 2 · Compliant with Yaoundé Zoning',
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
    badges: ['Validé ONIGC', 'Rentabilité locative'],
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
    engineerId: 'eng-3',
    norms: ['Eurocodes 2 & 8', 'CCTG', 'Normes CEMAC'],
    qrCodeId: 'SIDI-QR-2026-0360',
    priceFullPack: 260000,
    priceCalcOnly: 95000,
    dqeQuantities: { cementBags: 860, steelKg: 7900, blocksCount: 11200, timberM3: 6.0 },
    flexOptions: {
      redistribution: { active: true, price: 20000, label: 'Redistribution intérieure' },
      fondation: { active: true, price: 25000, label: 'Adaptation au sol / fondation' },
      facade: { active: true, price: 20000, label: 'Modification de façade' },
      vues3d: { active: true, price: 15000, label: 'Vues 3D supplémentaires' },
    },
    popularRank: 3,
    frontMeta: {
      dominantMaterial: { fr: 'Parpaing / Béton armé', en: 'Concrete Blocks / RC' },
      materials: ['parpaing'],
      pack: { fr: 'Archi + Béton armé + MEP + DQE', en: 'Arch + RC Structure + MEP + BOQ' },
      compliance: {
        fr: 'Validé ONIGC · Eurocode 2 · Sécurité incendie & permis de construire R+2',
        en: 'ONIGC Validated · Eurocode 2 · Fire Safety & G+2 Building Permit Ready',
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
    badges: ['Validé ONIGC', 'Bois local & Bambou'],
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
    engineerId: 'eng-2',
    norms: ['Eurocode 5', 'Normes CEMAC'],
    qrCodeId: 'SIDI-QR-2026-0095',
    priceFullPack: 85000,
    priceCalcOnly: 35000,
    dqeQuantities: { cementBags: 95, steelKg: 620, blocksCount: 1100, timberM3: 14.0 },
    flexOptions: {
      redistribution: { active: true, price: 15000, label: 'Redistribution intérieure' },
      fondation: { active: true, price: 20000, label: 'Adaptation au sol / fondation' },
      facade: { active: true, price: 15000, label: 'Modification de façade' },
      vues3d: { active: true, price: 10000, label: 'Vues 3D supplémentaires' },
    },
    popularRank: 4,
    frontMeta: {
      dominantMaterial: { fr: 'Bois local & Bambou', en: 'Local Timber & Bamboo' },
      materials: ['bois-bambou', 'ventilation'],
      pack: { fr: 'Plans archi + Charpente + DQE', en: 'Arch + Timber Frame + BOQ' },
      compliance: {
        fr: 'Validé ONIGC · Eurocode 5 (Structures Bois) · Zone côtière CEMAC',
        en: 'ONIGC Validated · Eurocode 5 (Timber) · CEMAC Coastal Zone',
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
    badges: ['Validé ONIGC', 'BTC économique'],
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
    engineerId: 'eng-1',
    norms: ['Normes CEMAC', 'DTU 20.1'],
    qrCodeId: 'SIDI-QR-2026-0068',
    priceFullPack: 45000,
    priceCalcOnly: 20000,
    dqeQuantities: { cementBags: 130, steelKg: 780, blocksCount: 2800, timberM3: 3.1 },
    flexOptions: {
      redistribution: { active: true, price: 10000, label: 'Redistribution intérieure' },
      fondation: { active: true, price: 15000, label: 'Adaptation au sol / fondation' },
      facade: { active: true, price: 10000, label: 'Modification de façade' },
      vues3d: { active: true, price: 5000, label: 'Vues 3D supplémentaires' },
    },
    popularRank: 5,
    frontMeta: {
      dominantMaterial: { fr: 'BTC & Bois local', en: 'CEB & Local Timber' },
      materials: ['btc', 'bois-bambou', 'ventilation'],
      pack: { fr: 'Plans archi + Structure + DQE', en: 'Arch Plans + Structure + BOQ' },
      compliance: {
        fr: 'Validé ONIGC · Normes CEMAC · Idéal primo-accédants & lots 150–250 m²',
        en: 'ONIGC Validated · CEMAC Standards · Ideal for 150–250 m² starter plots',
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
    badges: ['Validé ONIGC', 'Patio bioclimatique'],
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
    engineerId: 'eng-3',
    norms: ['Eurocodes 2 & 8', 'Normes CEMAC'],
    qrCodeId: 'SIDI-QR-2026-0165',
    priceFullPack: 140000,
    priceCalcOnly: 55000,
    dqeQuantities: { cementBags: 350, steelKg: 2900, blocksCount: 5400, timberM3: 2.8 },
    flexOptions: {
      redistribution: { active: true, price: 15000, label: 'Redistribution intérieure' },
      fondation: { active: true, price: 20000, label: 'Adaptation au sol / fondation' },
      facade: { active: true, price: 15000, label: 'Modification de façade' },
      vues3d: { active: true, price: 10000, label: 'Vues 3D supplémentaires' },
    },
    popularRank: 6,
    frontMeta: {
      dominantMaterial: { fr: 'Parpaing / Béton & Patio', en: 'Concrete / RC & Patio' },
      materials: ['parpaing', 'ventilation'],
      pack: { fr: 'Plans archi + Structure + DQE', en: 'Arch Plans + Structure + BOQ' },
      compliance: {
        fr: 'Validé ONIGC · Eurocode 2 · Adapté climat chaud-humide littoral (Douala)',
        en: 'ONIGC Validated · Eurocode 2 · Tuned for Douala Humid Coastal Climate',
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
    badges: ['Validé ONIGC', 'ERP & Habitation'],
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
    engineerId: 'eng-3',
    norms: ['Eurocodes 2 & 8', 'CCTG', 'Normes CEMAC'],
    qrCodeId: 'SIDI-QR-2026-0520',
    priceFullPack: 340000,
    priceCalcOnly: 125000,
    dqeQuantities: { cementBags: 1320, steelKg: 12400, blocksCount: 16500, timberM3: 8.5 },
    flexOptions: {
      redistribution: { active: true, price: 25000, label: 'Redistribution intérieure' },
      fondation: { active: true, price: 35000, label: 'Adaptation au sol / fondation' },
      facade: { active: true, price: 25000, label: 'Modification de façade' },
      vues3d: { active: true, price: 20000, label: 'Vues 3D supplémentaires' },
    },
    popularRank: 7,
    frontMeta: {
      dominantMaterial: { fr: 'Béton armé & Ailettes solaires', en: 'RC & Solar Fins' },
      materials: ['parpaing', 'ventilation'],
      pack: { fr: 'Archi + BA + MEP + SSI + DQE', en: 'Arch + RC + MEP + Fire + BOQ' },
      compliance: {
        fr: 'Validé ONIGC · Eurocodes 2 & 8 · ERP RDC + Habitation R+1 à R+3',
        en: 'ONIGC Validated · Eurocodes 2 & 8 · Commercial Ground + G+1..G+3',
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
    badges: ['Validé ONIGC', 'Pierre de taille'],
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
    engineerId: 'eng-2',
    norms: ['Eurocode 5', 'Normes CEMAC'],
    qrCodeId: 'SIDI-QR-2026-0082',
    priceFullPack: 60000,
    priceCalcOnly: 25000,
    dqeQuantities: { cementBags: 145, steelKg: 900, blocksCount: 2400, timberM3: 5.8 },
    flexOptions: {
      redistribution: { active: true, price: 15000, label: 'Redistribution intérieure' },
      fondation: { active: true, price: 20000, label: 'Adaptation au sol / fondation' },
      facade: { active: true, price: 15000, label: 'Modification de façade' },
      vues3d: { active: true, price: 10000, label: 'Vues 3D supplémentaires' },
    },
    popularRank: 8,
    frontMeta: {
      dominantMaterial: { fr: 'Pierre de taille & BTC', en: 'Cut Stone & CEB' },
      materials: ['btc', 'bois-bambou', 'ventilation'],
      pack: { fr: 'Plans archi + Structure + DQE', en: 'Arch Plans + Structure + BOQ' },
      compliance: {
        fr: 'Validé ONIGC · Normes CEMAC · Adapté hauts plateaux (Adamaoua / Ouest)',
        en: 'ONIGC Validated · CEMAC Standards · Adapted for Highlands (Adamawa / West)',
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
    flexOptions: ['Adaptation au sol / fondation (+20 000 FCFA)', 'Vues 3D supplémentaires (+10 000 FCFA)'],
    note: 'Terrain en pente légère 8 %, prévoir fosse biofil.',
    amount: 130000,
    payment: 'MTN MoMo',
    status: 'En modification',
    engineer: 'Ing. Jean-Marc Etoundi',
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
    flexOptions: ['Redistribution intérieure (+20 000 FCFA)'],
    note: 'Transformation RDC en 2 studios + 1 local commercial.',
    amount: 280000,
    payment: 'Virement bancaire',
    status: 'Payé',
    engineer: 'Ing. Patrick Kouam Fotso',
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
    engineer: 'Ing. Clarisse Ngo Bilong',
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
    flexOptions: ['Modification de façade (+15 000 FCFA)', 'Adaptation au sol / fondation (+20 000 FCFA)'],
    note: 'Orientation façade Sud-Est.',
    amount: 210000,
    payment: 'Carte Visa',
    status: 'En modification',
    engineer: 'Ing. Patrick Kouam Fotso',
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
    flexOptions: ['Redistribution intérieure (+10 000 FCFA)'],
    note: 'Version duplicable sur lotissement 10 parcelles.',
    amount: 55000,
    payment: 'MTN MoMo',
    status: 'Livré',
    engineer: 'Ing. Jean-Marc Etoundi',
  },
];

const SEED_USERS = [
  { id: 'USR-101', name: 'SCI Horizon Cameroun', role: 'Promoteur B2B', plan: 'Pack Promoteur (120 000 FCFA/mois)', city: 'Douala', status: 'Actif', ordersCount: 4 },
  { id: 'USR-102', name: 'ETS Bâtir Durable', role: 'Artisan / PME BTP', plan: 'Pack Artisan (35 000 FCFA/mois)', city: 'Yaoundé', status: 'Actif', ordersCount: 7 },
  { id: 'USR-103', name: 'Commune de Soa — Service Technique', role: 'Collectivité / Mairie', plan: 'Partenariat Collectivité', city: 'Soa', status: 'Actif', ordersCount: 2 },
  { id: 'USR-104', name: 'Ing. Jean-Marc Etoundi', role: 'Ingénieur ONIGC Validateur', plan: 'Accès Certification ONIGC', city: 'Yaoundé', status: 'Actif', ordersCount: 19 },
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
    message: 'Souhaite une démonstration du registre QR Code et de la bibliothèque de plans communaux.',
    status: 'Nouveau',
  },
];

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_en TEXT,
      typology TEXT NOT NULL DEFAULT 'Plain-pied',
      style TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'brouillon',
      badges_json TEXT NOT NULL DEFAULT '[]',
      surface_habitable REAL NOT NULL DEFAULT 100,
      surface_annexe REAL NOT NULL DEFAULT 0,
      length REAL NOT NULL DEFAULT 12,
      width REAL NOT NULL DEFAULT 10,
      plot_min_length REAL NOT NULL DEFAULT 16,
      plot_min_width REAL NOT NULL DEFAULT 14,
      bedrooms INTEGER NOT NULL DEFAULT 2,
      suites INTEGER NOT NULL DEFAULT 0,
      bathrooms INTEGER NOT NULL DEFAULT 1,
      parking INTEGER NOT NULL DEFAULT 1,
      roof_type TEXT DEFAULT '',
      constructive_system TEXT NOT NULL DEFAULT 'BTC',
      bioclimatic_options_json TEXT NOT NULL DEFAULT '[]',
      foundation_type TEXT DEFAULT '',
      main_image TEXT DEFAULT 'assets/plans/plan-mfoundi-btc.jpg',
      gallery3d_json TEXT NOT NULL DEFAULT '[]',
      blueprint_files_json TEXT NOT NULL DEFAULT '[]',
      deliverables_json TEXT NOT NULL DEFAULT '{}',
      onigc_validated INTEGER NOT NULL DEFAULT 0,
      engineer_id TEXT DEFAULT 'eng-1',
      norms_json TEXT NOT NULL DEFAULT '[]',
      qr_code_id TEXT DEFAULT '',
      price_full_pack INTEGER NOT NULL DEFAULT 95000,
      price_calc_only INTEGER NOT NULL DEFAULT 35000,
      dqe_quantities_json TEXT NOT NULL DEFAULT '{}',
      flex_options_json TEXT NOT NULL DEFAULT '{}',
      popular_rank INTEGER NOT NULL DEFAULT 99,
      front_meta_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      client TEXT NOT NULL,
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      city TEXT DEFAULT '',
      plan_id TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      flex_options_json TEXT NOT NULL DEFAULT '[]',
      note TEXT DEFAULT '',
      amount INTEGER NOT NULL DEFAULT 0,
      payment TEXT NOT NULL DEFAULT 'MTN MoMo',
      status TEXT NOT NULL DEFAULT 'Payé',
      engineer TEXT DEFAULT 'Ing. Jean-Marc Etoundi',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pricing_materials (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      price REAL NOT NULL,
      is_percent INTEGER NOT NULL DEFAULT 0,
      note TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS pricing_zones (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      coeff REAL NOT NULL DEFAULT 1.0,
      transport_note TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      plan TEXT NOT NULL,
      city TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Actif',
      orders_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS b2b_leads (
      id TEXT PRIMARY KEY,
      tier TEXT NOT NULL,
      name TEXT NOT NULL,
      organization TEXT DEFAULT '',
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      city TEXT DEFAULT '',
      message TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Nouveau',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS staff_accounts (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'engineer',
      engineer_id TEXT DEFAULT '',
      onigc_reg TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Actif',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (account_id) REFERENCES staff_accounts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      order_ids_json TEXT NOT NULL DEFAULT '[]',
      provider TEXT NOT NULL DEFAULT 'sandbox',
      channel TEXT NOT NULL DEFAULT 'mtn_momo',
      amount INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'XAF',
      customer_name TEXT DEFAULT '',
      customer_phone TEXT DEFAULT '',
      customer_email TEXT DEFAULT '',
      customer_city TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      provider_ref TEXT DEFAULT '',
      receipt_number TEXT DEFAULT '',
      paid_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function safeJson(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch (_) {
    return fallback;
  }
}

function rowToProject(row) {
  const frontMeta = safeJson(row.front_meta_json, {});
  return {
    id: row.id,
    name: row.name,
    nameEn: row.name_en || row.name,
    typology: row.typology,
    style: row.style || '',
    status: row.status,
    badges: safeJson(row.badges_json, []),
    surfaceHabitable: Number(row.surface_habitable) || 0,
    surfaceAnnexe: Number(row.surface_annexe) || 0,
    length: Number(row.length) || 0,
    width: Number(row.width) || 0,
    plotMinLength: Number(row.plot_min_length) || 0,
    plotMinWidth: Number(row.plot_min_width) || 0,
    bedrooms: Number(row.bedrooms) || 0,
    suites: Number(row.suites) || 0,
    bathrooms: Number(row.bathrooms) || 0,
    parking: Number(row.parking) || 0,
    roofType: row.roof_type || '',
    constructiveSystem: row.constructive_system || 'BTC',
    bioclimaticOptions: safeJson(row.bioclimatic_options_json, []),
    foundationType: row.foundation_type || '',
    mainImage: row.main_image || 'assets/plans/plan-mfoundi-btc.jpg',
    mainImagePosition: frontMeta.mainImagePosition || '50% 50%',
    gallery3d: safeJson(row.gallery3d_json, []),
    blueprintFiles: safeJson(row.blueprint_files_json, []),
    deliverables: safeJson(row.deliverables_json, { pdf: '', dwg: '', rsa: '', dqe: '' }),
    onigcValidated: Boolean(row.onigc_validated),
    onacValidated: Boolean(frontMeta.onacValidated),
    engineerId: row.engineer_id || 'eng-1',
    norms: safeJson(row.norms_json, []),
    qrCodeId: row.qr_code_id || '',
    priceFullPack: Number(row.price_full_pack) || 0,
    priceCalcOnly: Number(row.price_calc_only) || 0,
    dqeQuantities: safeJson(row.dqe_quantities_json, { cementBags: 0, steelKg: 0, blocksCount: 0, timberM3: 0 }),
    flexOptions: safeJson(row.flex_options_json, {}),
    popularRank: Number(row.popular_rank) || 99,
    frontMeta,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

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

function projectToFront(proj) {
  const meta = proj.frontMeta || {};
  const normsText = (proj.norms || []).join(' · ') || 'Normes CEMAC';
  const bioclimMap = {
    ventilation: 'ventilation naturelle traversante',
    debords: 'débords solaires protecteurs',
    eau: 'récupération d’eau de pluie',
    inertie: 'inertie thermique bioclimatique',
  };
  const bioclimList = (proj.bioclimaticOptions || []).map((id) => bioclimMap[id] || id).join(', ');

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
    materials: Array.isArray(meta.materials) && meta.materials.length > 0 ? meta.materials : deriveMaterialsTags(proj),
    price: proj.priceFullPack,
    pack: meta.pack || {
      fr: 'Plans archi + Structure + DQE',
      en: 'Arch Plans + Structure + BOQ',
    },
    image: proj.mainImage || 'assets/plans/plan-mfoundi-btc.jpg',
    imagePosition: proj.mainImagePosition || '50% 50%',
    popularRank: proj.popularRank || 50,
    onigcValidated: proj.onigcValidated,
    onacValidated: Boolean(proj.onacValidated),
    qrCodeId: proj.qrCodeId,
    compliance: meta.compliance || {
      fr: `${proj.onigcValidated && proj.onacValidated ? 'Validé ONIGC & ONAC' : proj.onigcValidated ? 'Validé ONIGC' : proj.onacValidated ? 'Validé ONAC' : 'En relecture ONIGC / ONAC'} · ${normsText}`,
      en: `${proj.onigcValidated && proj.onacValidated ? 'ONIGC & ONAC Validated' : proj.onigcValidated ? 'ONIGC Validated' : proj.onacValidated ? 'ONAC Validated' : 'ONIGC / ONAC Review'} · ${normsText}`,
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

function upsertProject(proj) {
  const existing = db.prepare('SELECT id, front_meta_json, popular_rank FROM projects WHERE id = ?').get(proj.id);
  const mergedFrontMeta = Object.assign(
    {},
    existing ? safeJson(existing.front_meta_json, {}) : {},
    proj.frontMeta || {}
  );
  if (typeof proj.mainImagePosition === 'string' && proj.mainImagePosition.trim()) {
    mergedFrontMeta.mainImagePosition = proj.mainImagePosition.trim();
  }
  if (typeof proj.onacValidated === 'boolean') {
    mergedFrontMeta.onacValidated = proj.onacValidated;
  }
  // Keep dominantMaterial synced if user changed constructiveSystem in admin
  if (existing && proj.constructiveSystem && !proj.frontMeta) {
    mergedFrontMeta.dominantMaterial = { fr: proj.constructiveSystem, en: proj.constructiveSystem };
    mergedFrontMeta.materials = deriveMaterialsTags(proj);
  }

  const stmt = db.prepare(`
    INSERT INTO projects (
      id, name, name_en, typology, style, status, badges_json,
      surface_habitable, surface_annexe, length, width, plot_min_length, plot_min_width,
      bedrooms, suites, bathrooms, parking, roof_type, constructive_system,
      bioclimatic_options_json, foundation_type, main_image, gallery3d_json,
      blueprint_files_json, deliverables_json, onigc_validated, engineer_id,
      norms_json, qr_code_id, price_full_pack, price_calc_only,
      dqe_quantities_json, flex_options_json, popular_rank, front_meta_json, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, datetime('now')
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      name_en = excluded.name_en,
      typology = excluded.typology,
      style = excluded.style,
      status = excluded.status,
      badges_json = excluded.badges_json,
      surface_habitable = excluded.surface_habitable,
      surface_annexe = excluded.surface_annexe,
      length = excluded.length,
      width = excluded.width,
      plot_min_length = excluded.plot_min_length,
      plot_min_width = excluded.plot_min_width,
      bedrooms = excluded.bedrooms,
      suites = excluded.suites,
      bathrooms = excluded.bathrooms,
      parking = excluded.parking,
      roof_type = excluded.roof_type,
      constructive_system = excluded.constructive_system,
      bioclimatic_options_json = excluded.bioclimatic_options_json,
      foundation_type = excluded.foundation_type,
      main_image = excluded.main_image,
      gallery3d_json = excluded.gallery3d_json,
      blueprint_files_json = excluded.blueprint_files_json,
      deliverables_json = excluded.deliverables_json,
      onigc_validated = excluded.onigc_validated,
      engineer_id = excluded.engineer_id,
      norms_json = excluded.norms_json,
      qr_code_id = excluded.qr_code_id,
      price_full_pack = excluded.price_full_pack,
      price_calc_only = excluded.price_calc_only,
      dqe_quantities_json = excluded.dqe_quantities_json,
      flex_options_json = excluded.flex_options_json,
      popular_rank = excluded.popular_rank,
      front_meta_json = excluded.front_meta_json,
      updated_at = datetime('now')
  `);

  stmt.run(
    String(proj.id).trim(),
    String(proj.name || 'Projet sans nom').trim(),
    String(proj.nameEn || proj.name || 'Unnamed Project').trim(),
    proj.typology || 'Plain-pied',
    proj.style || '',
    proj.status === 'publie' ? 'publie' : 'brouillon',
    JSON.stringify(Array.isArray(proj.badges) ? proj.badges : []),
    Number(proj.surfaceHabitable) || 0,
    Number(proj.surfaceAnnexe) || 0,
    Number(proj.length) || 0,
    Number(proj.width) || 0,
    Number(proj.plotMinLength) || 0,
    Number(proj.plotMinWidth) || 0,
    Number(proj.bedrooms) || 0,
    Number(proj.suites) || 0,
    Number(proj.bathrooms) || 0,
    Number(proj.parking) || 0,
    proj.roofType || '',
    proj.constructiveSystem || 'BTC',
    JSON.stringify(Array.isArray(proj.bioclimaticOptions) ? proj.bioclimaticOptions : []),
    proj.foundationType || '',
    proj.mainImage || 'assets/plans/plan-mfoundi-btc.jpg',
    JSON.stringify(Array.isArray(proj.gallery3d) ? proj.gallery3d : []),
    JSON.stringify(Array.isArray(proj.blueprintFiles) ? proj.blueprintFiles : []),
    JSON.stringify(proj.deliverables || { pdf: '', dwg: '', rsa: '', dqe: '' }),
    proj.onigcValidated ? 1 : 0,
    proj.engineerId || 'eng-1',
    JSON.stringify(Array.isArray(proj.norms) ? proj.norms : []),
    proj.qrCodeId || `SIDI-QR-2026-${Date.now().toString().slice(-4)}`,
    Number(proj.priceFullPack) || 0,
    Number(proj.priceCalcOnly) || 0,
    JSON.stringify(proj.dqeQuantities || { cementBags: 0, steelKg: 0, blocksCount: 0, timberM3: 0 }),
    JSON.stringify(proj.flexOptions || {}),
    Number(proj.popularRank) || (existing ? Number(existing.popular_rank) : 50),
    JSON.stringify(mergedFrontMeta)
  );

  return getProjectById(proj.id);
}

function getAllProjects() {
  return db
    .prepare('SELECT * FROM projects ORDER BY popular_rank ASC, updated_at DESC')
    .all()
    .map(rowToProject);
}

function getPublishedFrontProjects() {
  return db
    .prepare("SELECT * FROM projects WHERE status = 'publie' ORDER BY popular_rank ASC, updated_at DESC")
    .all()
    .map(rowToProject)
    .map(projectToFront);
}

function getPublicProjectDetail(id) {
  const proj = getProjectById(id);
  if (!proj) return null;
  const front = projectToFront(proj);
  const engineer = ENGINEERS_ONIGC.find((e) => e.id === proj.engineerId) || ENGINEERS_ONIGC[0];
  const allPublished = getPublishedFrontProjects();
  const similar = allPublished
    .filter((p) => p.id !== proj.id)
    .sort((a, b) => {
      const aSame = a.typology === front.typology ? 0 : 1;
      const bSame = b.typology === front.typology ? 0 : 1;
      if (aSame !== bSame) return aSame - bSame;
      return Math.abs(a.surface - front.surface) - Math.abs(b.surface - front.surface);
    })
    .slice(0, 3);

  return {
    project: proj,
    front,
    engineer,
    similar,
  };
}

function getProjectById(id) {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  return row ? rowToProject(row) : null;
}

function deleteProject(id) {
  const res = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  return res.changes > 0;
}

function rowToOrder(row) {
  return {
    id: row.id,
    date: row.date,
    client: row.client,
    email: row.email || '',
    phone: row.phone || '',
    city: row.city || '',
    planId: row.plan_id,
    planName: row.plan_name,
    flexOptions: safeJson(row.flex_options_json, []),
    note: row.note || '',
    amount: Number(row.amount) || 0,
    payment: row.payment || 'MTN MoMo',
    status: row.status || 'Payé',
    engineer: row.engineer || 'Ing. Jean-Marc Etoundi',
    createdAt: row.created_at,
  };
}

function getAllOrders() {
  return db.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC').all().map(rowToOrder);
}

function createOrder(payload) {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const dateStr = payload.date || `${dd}/${mm}/${yyyy}`;
  const id = payload.id || `CMD-${yyyy}-${Math.floor(100 + Math.random() * 900)}${Date.now().toString().slice(-2)}`;

  const proj = payload.planId ? getProjectById(payload.planId) : null;
  const eng = proj ? ENGINEERS_ONIGC.find((e) => e.id === proj.engineerId) : ENGINEERS_ONIGC[0];
  const flexArr = Array.isArray(payload.flexOptions) ? payload.flexOptions : [];
  const defaultStatus = payload.status || (flexArr.length > 0 ? 'En modification' : 'Payé');

  db.prepare(`
    INSERT INTO orders (
      id, date, client, email, phone, city, plan_id, plan_name,
      flex_options_json, note, amount, payment, status, engineer
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    dateStr,
    String(payload.client || 'Client SIDI-CAM').trim(),
    String(payload.email || '').trim(),
    String(payload.phone || '').trim(),
    String(payload.city || 'Yaoundé').trim(),
    String(payload.planId || 'CUSTOM'),
    String(payload.planName || (proj ? proj.name : payload.planId || 'Dossier SIDI-CAM')),
    JSON.stringify(flexArr),
    String(payload.note || '').trim(),
    Number(payload.amount) || 0,
    String(payload.payment || 'MTN MoMo'),
    defaultStatus,
    payload.engineer || (eng ? eng.name : ENGINEERS_ONIGC[0].name)
  );

  return rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id));
}

function updateOrderStatus(id, status) {
  const allowed = ['En attente de paiement', 'Payé', 'En modification', 'Livré', 'Annulé'];
  if (!allowed.includes(status)) return null;
  const res = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
  if (res.changes === 0) return null;
  return rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id));
}

/* ==================== PAYMENTS & FCFA RECEIPTS ==================== */

function rowToPayment(row) {
  if (!row) return null;
  return {
    id: row.id,
    orderIds: safeJson(row.order_ids_json, []),
    provider: row.provider,
    channel: row.channel,
    amount: Number(row.amount) || 0,
    currency: row.currency || 'XAF',
    customerName: row.customer_name || '',
    customerPhone: row.customer_phone || '',
    customerEmail: row.customer_email || '',
    customerCity: row.customer_city || '',
    status: row.status,
    providerRef: row.provider_ref || '',
    receiptNumber: row.receipt_number || '',
    paidAt: row.paid_at || '',
    createdAt: row.created_at,
  };
}

function createPaymentRecord(payload) {
  const yyyy = new Date().getFullYear();
  const id = `PAY-${yyyy}-${Math.floor(1000 + Math.random() * 9000)}${Date.now().toString().slice(-3)}`;
  db.prepare(`
    INSERT INTO payments (
      id, order_ids_json, provider, channel, amount, currency,
      customer_name, customer_phone, customer_email, customer_city,
      status, provider_ref
    ) VALUES (?, ?, ?, ?, ?, 'XAF', ?, ?, ?, ?, 'pending', ?)
  `).run(
    id,
    JSON.stringify(Array.isArray(payload.orderIds) ? payload.orderIds : []),
    String(payload.provider || 'sandbox'),
    String(payload.channel || 'mtn_momo'),
    Number(payload.amount) || 0,
    String(payload.customerName || '').trim(),
    String(payload.customerPhone || '').trim(),
    String(payload.customerEmail || '').trim(),
    String(payload.customerCity || 'Yaoundé').trim(),
    String(payload.providerRef || '')
  );
  return getPaymentById(id);
}

function updatePaymentProviderRef(id, provider, providerRef) {
  db.prepare('UPDATE payments SET provider = ?, provider_ref = ? WHERE id = ?').run(
    String(provider || 'sandbox'),
    String(providerRef || ''),
    id
  );
  return getPaymentById(id);
}

function getPaymentById(id) {
  const row = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
  if (!row) return null;
  const payment = rowToPayment(row);
  payment.orders = payment.orderIds
    .map((oid) => db.prepare('SELECT * FROM orders WHERE id = ?').get(oid))
    .filter(Boolean)
    .map(rowToOrder);
  return payment;
}

function getAllPayments() {
  return db
    .prepare('SELECT * FROM payments ORDER BY created_at DESC')
    .all()
    .map(rowToPayment);
}

/**
 * Traitement idempotent d'un événement webhook de paiement (paid / failed / cancelled).
 */
function applyPaymentWebhook(paymentId, outcome, meta) {
  const existing = getPaymentById(paymentId);
  if (!existing) return null;

  // Idempotence: if already paid, do not re-transition or regenerate receipt
  if (existing.status === 'paid') {
    return existing;
  }

  const normalized = String(outcome || '').toLowerCase();
  const channelLabel = (meta && meta.channelLabel) || null;
  const channelCode = (meta && meta.channel) || existing.channel;

  if (normalized === 'paid' || normalized === 'complete' || normalized === 'success') {
    const yyyy = new Date().getFullYear();
    const receiptNumber = `REC-${yyyy}-${Math.floor(10000 + Math.random() * 90000)}`;
    const paidAt = new Date().toISOString();

    const nextProviderRef = (meta && meta.providerRef) || existing.providerRef || '';
    db.prepare(
      'UPDATE payments SET status = ?, channel = ?, receipt_number = ?, paid_at = ?, provider_ref = ? WHERE id = ?'
    ).run('paid', channelCode, receiptNumber, paidAt, nextProviderRef, paymentId);

    // Transition all linked orders from 'En attente de paiement' to 'En modification' (if FlexPlan) or 'Payé'
    existing.orders.forEach((order) => {
      const nextStatus =
        Array.isArray(order.flexOptions) && order.flexOptions.length > 0
          ? 'En modification'
          : 'Payé';
      if (channelLabel) {
        db.prepare('UPDATE orders SET status = ?, payment = ? WHERE id = ?').run(
          nextStatus,
          channelLabel,
          order.id
        );
      } else {
        db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(nextStatus, order.id);
      }
    });

    return getPaymentById(paymentId);
  }

  const finalStatus = normalized === 'cancelled' ? 'cancelled' : 'failed';
  db.prepare('UPDATE payments SET status = ? WHERE id = ?').run(finalStatus, paymentId);
  if (finalStatus === 'cancelled') {
    existing.orders.forEach((order) => {
      if (order.status === 'En attente de paiement') {
        db.prepare('UPDATE orders SET status = ? WHERE id = ?').run('Annulé', order.id);
      }
    });
  }
  return getPaymentById(paymentId);
}

function getPricing() {
  const materials = db
    .prepare('SELECT * FROM pricing_materials ORDER BY sort_order ASC')
    .all()
    .map((m) => ({
      id: m.id,
      name: m.name,
      unit: m.unit,
      price: Number(m.price),
      isPercent: Boolean(m.is_percent),
      note: m.note || '',
    }));

  const zones = db
    .prepare('SELECT * FROM pricing_zones ORDER BY sort_order ASC')
    .all()
    .map((z) => ({
      id: z.id,
      name: z.name,
      coeff: Number(z.coeff),
      transportNote: z.transport_note || '',
    }));

  return { materials, zones };
}

function savePricing(pricing) {
  const matStmt = db.prepare('UPDATE pricing_materials SET price = ? WHERE id = ?');
  if (Array.isArray(pricing.materials)) {
    for (const m of pricing.materials) {
      matStmt.run(Number(m.price) || 0, m.id);
    }
  }
  const zoneStmt = db.prepare('UPDATE pricing_zones SET coeff = ? WHERE id = ?');
  if (Array.isArray(pricing.zones)) {
    for (const z of pricing.zones) {
      zoneStmt.run(Number(z.coeff) || 1, z.id);
    }
  }
  return getPricing();
}

function resetPricing() {
  db.exec('DELETE FROM pricing_materials; DELETE FROM pricing_zones;');
  const matStmt = db.prepare(
    'INSERT INTO pricing_materials (id, name, unit, price, is_percent, note, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  DEFAULT_PRICING.materials.forEach((m, i) => {
    matStmt.run(m.id, m.name, m.unit, m.price, m.isPercent ? 1 : 0, m.note, i);
  });
  const zoneStmt = db.prepare(
    'INSERT INTO pricing_zones (id, name, coeff, transport_note, sort_order) VALUES (?, ?, ?, ?, ?)'
  );
  DEFAULT_PRICING.zones.forEach((z, i) => {
    zoneStmt.run(z.id, z.name, z.coeff, z.transportNote, i);
  });
  return getPricing();
}

/**
 * Calibre le simulateur public à partir du référentiel prix FCFA et des coefficients de zone
 */
function computeSimulatorConfig(pricing) {
  const mats = new Map(pricing.materials.map((m) => [m.id, Number(m.price)]));
  const zones = new Map(pricing.zones.map((z) => [z.id, Number(z.coeff)]));

  const cimentRatio = (mats.get('ciment') || 5200) / 5200;
  const acierRatio = (mats.get('acier') || 685000) / 685000;
  const parpaingRatio = (mats.get('parpaing') || 475) / 475;
  const btcRatio = (mats.get('btc') || 240) / 240;
  const laborFactor = (1 + (mats.get('maindoeuvre') || 34) / 100) / 1.34;

  // Weighted market price index relative to baseline (1.00 = default Cameroon 2026 benchmark)
  const marketIndex = (0.35 * cimentRatio + 0.30 * acierRatio + 0.20 * parpaingRatio + 0.15 * btcRatio) * laborFactor;

  const btcRelative = Math.max(0.75, Math.min(1.08, 0.91 * (0.7 + 0.3 * (btcRatio / Math.max(0.2, parpaingRatio)))));

  const yde = zones.get('yde') || 1.05;
  const dla = zones.get('dla') || 1.08;
  const ouest = zones.get('ouest') || 0.96;
  const sud = zones.get('sud') || 1.02;
  const nord = zones.get('nord') || 1.12;

  return {
    baseRatePerSqm: {
      'plain-pied': Math.round((215000 * marketIndex) / 500) * 500,
      r1: Math.round((245000 * marketIndex) / 500) * 500,
      r2r3: Math.round((275000 * marketIndex) / 500) * 500,
    },
    systemMultiplier: {
      parpaing: 1.0,
      btc: Number(btcRelative.toFixed(3)),
      standing: 1.32,
    },
    locationMultiplier: {
      metropole: Number(((yde + dla) / 2).toFixed(3)),
      region: Number(((ouest + sud + nord) / 3).toFixed(3)),
    },
    zones: pricing.zones,
    breakdownShares: {
      parpaing: { gros: 0.36, murs: 0.28, second: 0.36 },
      btc: { gros: 0.35, murs: 0.24, second: 0.41 },
      standing: { gros: 0.32, murs: 0.25, second: 0.43 },
    },
  };
}

function getAllUsers() {
  return db.prepare('SELECT * FROM users ORDER BY id ASC').all().map((u) => ({
    id: u.id,
    name: u.name,
    role: u.role,
    plan: u.plan,
    city: u.city || '',
    status: u.status,
    ordersCount: Number(u.orders_count) || 0,
  }));
}

function toggleUserStatus(id) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!row) return null;
  const nextStatus = row.status === 'Actif' ? 'Suspendu' : 'Actif';
  db.prepare('UPDATE users SET status = ? WHERE id = ?').run(nextStatus, id);
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    plan: row.plan,
    city: row.city || '',
    status: nextStatus,
    ordersCount: Number(row.orders_count) || 0,
  };
}

function getAllLeads() {
  return db.prepare('SELECT * FROM b2b_leads ORDER BY created_at DESC').all().map((l) => ({
    id: l.id,
    tier: l.tier,
    name: l.name,
    organization: l.organization || '',
    email: l.email || '',
    phone: l.phone || '',
    city: l.city || '',
    message: l.message || '',
    status: l.status || 'Nouveau',
    createdAt: l.created_at,
  }));
}

function createLead(payload) {
  const id = `LEAD-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
  db.prepare(`
    INSERT INTO b2b_leads (id, tier, name, organization, email, phone, city, message, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Nouveau')
  `).run(
    id,
    String(payload.tier || 'Offre Pro / B2B').trim(),
    String(payload.name || '').trim(),
    String(payload.organization || '').trim(),
    String(payload.email || '').trim(),
    String(payload.phone || '').trim(),
    String(payload.city || '').trim(),
    String(payload.message || '').trim()
  );
  return getAllLeads().find((l) => l.id === id);
}

function updateLeadStatus(id, status) {
  const allowed = ['Nouveau', 'Contacté', 'Converti'];
  if (!allowed.includes(status)) return null;
  const res = db.prepare('UPDATE b2b_leads SET status = ? WHERE id = ?').run(status, id);
  if (res.changes === 0) return null;
  return getAllLeads().find((l) => l.id === id);
}

/* ==================== AUTH, SESSIONS & CLIENT TRACKING ==================== */

function toSafeStaffAccount(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    engineerId: row.engineer_id || '',
    onigcReg: row.onigc_reg || '',
    status: row.status,
  };
}

function authenticateStaff(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const row = db
    .prepare('SELECT * FROM staff_accounts WHERE lower(email) = ?')
    .get(cleanEmail);
  if (!row || row.status !== 'Actif') return null;
  if (!auth.verifyPassword(password, row.password_hash)) return null;

  const token = auth.generateSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (token, account_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    row.id,
    expiresAt
  );
  return { token, expiresAt, account: toSafeStaffAccount(row) };
}

function getSessionAccount(token) {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT s.token, s.expires_at, a.*
       FROM sessions s
       JOIN staff_accounts a ON a.id = s.account_id
       WHERE s.token = ?`
    )
    .get(token);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now() || row.status !== 'Actif') {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return toSafeStaffAccount(row);
}

function deleteSession(token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

function listStaffAccounts() {
  return db
    .prepare('SELECT * FROM staff_accounts ORDER BY role ASC, name ASC')
    .all()
    .map(toSafeStaffAccount);
}

function normalizeDigits(str) {
  return String(str || '').replace(/\D+/g, '');
}

function trackClientOrder(orderId, contact) {
  const cleanId = String(orderId || '').trim().toUpperCase();
  const cleanContact = String(contact || '').trim();
  if (!cleanId || !cleanContact) return null;

  const row = db.prepare('SELECT * FROM orders WHERE upper(id) = ?').get(cleanId);
  if (!row) return null;

  const inputEmail = cleanContact.toLowerCase();
  const orderEmail = String(row.email || '').trim().toLowerCase();
  const inputDigits = normalizeDigits(cleanContact);
  const orderDigits = normalizeDigits(row.phone);

  const emailMatch = Boolean(orderEmail && inputEmail === orderEmail);
  const phoneMatch = Boolean(
    inputDigits.length >= 6 &&
      orderDigits.length >= 6 &&
      (orderDigits.endsWith(inputDigits) || inputDigits.endsWith(orderDigits))
  );

  if (!emailMatch && !phoneMatch) return null;

  const order = rowToOrder(row);
  const proj = getProjectById(order.planId);
  const deliverableLinks = [];

  if (order.status === 'Livré' && proj && proj.deliverables) {
    const labels = {
      pdf: 'Plans d’architecture cotés (PDF)',
      dwg: 'Source CAO modifiable (DWG)',
      rsa: 'Note de calcul structure (RSA / PDF)',
      dqe: 'Devis Quantitatif & Estimatif (DQE Excel)',
    };
    Object.keys(labels).forEach((k) => {
      const val = proj.deliverables[k];
      if (!val) return;
      if (String(val).startsWith('/api/deliverables/')) {
        const fname = decodeURIComponent(val.split('/').pop());
        deliverableLinks.push({
          key: k,
          label: labels[k],
          filename: fname,
          downloadUrl: auth.signDeliverableUrl(fname, order.id, 1800),
          ready: true,
        });
      } else {
        deliverableLinks.push({
          key: k,
          label: labels[k],
          filename: String(val),
          downloadUrl: null,
          ready: false,
        });
      }
    });
  }

  return {
    id: order.id,
    date: order.date,
    client: order.client,
    city: order.city,
    planId: order.planId,
    planName: order.planName,
    flexOptions: order.flexOptions,
    note: order.note,
    amount: order.amount,
    payment: order.payment,
    status: order.status,
    engineer: order.engineer,
    qrCodeId: proj ? proj.qrCodeId : '',
    onigcValidated: proj ? proj.onigcValidated : false,
    deliverables: deliverableLinks,
  };
}

function seedIfEmpty() {
  const projectCount = db.prepare('SELECT COUNT(*) AS c FROM projects').get().c;
  if (projectCount === 0) {
    SEED_PROJECTS.forEach((p) => upsertProject(p));
  }

  const orderCount = db.prepare('SELECT COUNT(*) AS c FROM orders').get().c;
  if (orderCount === 0) {
    SEED_ORDERS.forEach((o) => createOrder(o));
  }

  const matCount = db.prepare('SELECT COUNT(*) AS c FROM pricing_materials').get().c;
  if (matCount === 0) {
    resetPricing();
  }

  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (userCount === 0) {
    const stmt = db.prepare(
      'INSERT INTO users (id, name, role, plan, city, status, orders_count) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    SEED_USERS.forEach((u) => stmt.run(u.id, u.name, u.role, u.plan, u.city, u.status, u.ordersCount));
  }

  const leadCount = db.prepare('SELECT COUNT(*) AS c FROM b2b_leads').get().c;
  if (leadCount === 0) {
    const stmt = db.prepare(
      'INSERT INTO b2b_leads (id, tier, name, organization, email, phone, city, message, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    SEED_LEADS.forEach((l) =>
      stmt.run(l.id, l.tier, l.name, l.organization, l.email, l.phone, l.city, l.message, l.status)
    );
  }

  const staffCount = db.prepare('SELECT COUNT(*) AS c FROM staff_accounts').get().c;
  if (staffCount === 0) {
    const stmt = db.prepare(
      'INSERT INTO staff_accounts (id, email, name, role, engineer_id, onigc_reg, password_hash, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    stmt.run(
      'STAFF-ADMIN-1',
      'admin@masterdesign.cm',
      'Direction Master Design',
      'admin',
      '',
      'Direction Générale',
      auth.hashPassword('MasterDesign2026!'),
      'Actif'
    );
    stmt.run(
      'STAFF-ENG-1',
      'etoundi@masterdesign.cm',
      'Ing. Jean-Marc Etoundi',
      'engineer',
      'eng-1',
      'ONIGC N° 0412-GC',
      auth.hashPassword('Onigc2026!'),
      'Actif'
    );
  }
}

initSchema();
seedIfEmpty();

module.exports = {
  DB_PATH,
  UPLOADS_PUBLIC_DIR,
  UPLOADS_DELIVERABLES_DIR,
  ENGINEERS_ONIGC,
  getAllProjects,
  getPublishedFrontProjects,
  getPublicProjectDetail,
  getProjectById,
  upsertProject,
  deleteProject,
  getAllOrders,
  createOrder,
  updateOrderStatus,
  createPaymentRecord,
  updatePaymentProviderRef,
  getPaymentById,
  getAllPayments,
  applyPaymentWebhook,
  getPricing,
  savePricing,
  resetPricing,
  computeSimulatorConfig,
  getAllUsers,
  toggleUserStatus,
  getAllLeads,
  createLead,
  updateLeadStatus,
  authenticateStaff,
  getSessionAccount,
  deleteSession,
  listStaffAccounts,
  trackClientOrder,
};
