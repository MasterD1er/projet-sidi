/**
 * SIDI-CAM — Dataset des plans d'architecture, options FlexPlan et paramètres simulateur
 * Master Design SARL — Yaoundé, Cameroun
 */
(function (global) {
  'use strict';

  const TYPOLOGIES = [
    { id: 'plain-pied', fr: 'Plain-pied', en: 'Single-story' },
    { id: 'duplex', fr: 'Duplex', en: 'Duplex' },
    { id: 'immeuble', fr: 'Immeuble R+1 à R+3', en: 'Building G+1 to G+3' },
    { id: 'economique', fr: 'Habitat économique', en: 'Affordable Eco-Home' },
  ];

  const MATERIAL_TAGS = [
    { id: 'btc', fr: 'BTC (Terre comprimée)', en: 'CEB (Compressed Earth)' },
    { id: 'parpaing', fr: 'Parpaing / Béton armé', en: 'Concrete Blocks / RC' },
    { id: 'bois-bambou', fr: 'Bois local & Bambou', en: 'Local Timber & Bamboo' },
    { id: 'ventilation', fr: 'Ventilation naturelle', en: 'Natural Ventilation' },
  ];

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

  const PLANS = [
    {
      id: 'MD-BTC-115',
      title: {
        fr: 'Villa Mfoundi BTC',
        en: 'Mfoundi CEB Villa',
      },
      typology: 'plain-pied',
      surface: 115,
      length: 14,
      width: 10,
      bedrooms: 3,
      dominantMaterial: { fr: 'BTC & Bois local', en: 'CEB & Local Timber' },
      materials: ['btc', 'ventilation'],
      price: 100000,
      pack: {
        fr: 'Plans archi + Structure + DQE',
        en: 'Arch Plans + Structure + BOQ',
      },
      image: 'assets/plans/plan-mfoundi-btc.jpg',
      popularRank: 1,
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
    {
      id: 'MD-DPX-210',
      title: {
        fr: 'Duplex Bastos Bioclimatique',
        en: 'Bastos Bioclimatic Duplex',
      },
      typology: 'duplex',
      surface: 210,
      length: 16,
      width: 12,
      bedrooms: 4,
      dominantMaterial: { fr: 'BTC / Béton & Brise-soleil', en: 'CEB / RC & Louvers' },
      materials: ['btc', 'parpaing', 'ventilation'],
      price: 175000,
      pack: {
        fr: 'Plans archi + Structure + MEP + DQE',
        en: 'Arch + Structure + MEP + BOQ',
      },
      image: 'assets/plans/plan-bastos-duplex.jpg',
      popularRank: 2,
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
    {
      id: 'MD-KRI-095',
      title: {
        fr: 'Résidence Kribi Bois & Bambou',
        en: 'Kribi Timber & Bamboo Residence',
      },
      typology: 'plain-pied',
      surface: 95,
      length: 13,
      width: 9,
      bedrooms: 2,
      dominantMaterial: { fr: 'Bois local & Bambou', en: 'Local Timber & Bamboo' },
      materials: ['bois-bambou', 'ventilation'],
      price: 85000,
      pack: {
        fr: 'Plans archi + Charpente + DQE',
        en: 'Arch + Timber Frame + BOQ',
      },
      image: 'assets/plans/plan-kribi-bois.jpg',
      popularRank: 4,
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
    {
      id: 'MD-IMM-360',
      title: {
        fr: 'Immeuble Biyem-Assi R+2 Locatif',
        en: 'Biyem-Assi G+2 Rental Building',
      },
      typology: 'immeuble',
      surface: 360,
      length: 18,
      width: 12,
      bedrooms: 4,
      dominantMaterial: { fr: 'Parpaing / Béton armé', en: 'Concrete Blocks / RC' },
      materials: ['parpaing'],
      price: 260000,
      pack: {
        fr: 'Archi + Béton armé + MEP + DQE',
        en: 'Arch + RC Structure + MEP + BOQ',
      },
      image: 'assets/plans/plan-biyemassi-r2.jpg',
      popularRank: 3,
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
    {
      id: 'MD-ECO-068',
      title: {
        fr: 'Éco-Foyer Soa Compact',
        en: 'Soa Compact Eco-Home',
      },
      typology: 'economique',
      surface: 68,
      length: 10,
      width: 8,
      bedrooms: 2,
      dominantMaterial: { fr: 'BTC & Bois local', en: 'CEB & Local Timber' },
      materials: ['btc', 'bois-bambou', 'ventilation'],
      price: 45000,
      pack: {
        fr: 'Plans archi + Structure + DQE',
        en: 'Arch Plans + Structure + BOQ',
      },
      image: 'assets/plans/plan-soa-eco.svg',
      popularRank: 5,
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
    {
      id: 'MD-DPX-165',
      title: {
        fr: 'Villa Nyalla R+1 Patio',
        en: 'Nyalla G+1 Courtyard Villa',
      },
      typology: 'duplex',
      surface: 165,
      length: 14,
      width: 11,
      bedrooms: 3,
      dominantMaterial: { fr: 'Parpaing / Béton & Patio', en: 'Concrete / RC & Patio' },
      materials: ['parpaing', 'ventilation'],
      price: 140000,
      pack: {
        fr: 'Plans archi + Structure + DQE',
        en: 'Arch Plans + Structure + BOQ',
      },
      image: 'assets/plans/plan-nyalla-patio.jpg',
      popularRank: 6,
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
    {
      id: 'MD-IMM-520',
      title: {
        fr: 'Immeuble Bonapriso R+3 Mixte',
        en: 'Bonapriso G+3 Mixed-Use Building',
      },
      typology: 'immeuble',
      surface: 520,
      length: 20,
      width: 14,
      bedrooms: 4,
      dominantMaterial: { fr: 'Béton armé & Ailettes solaires', en: 'RC & Solar Fins' },
      materials: ['parpaing', 'ventilation'],
      price: 340000,
      pack: {
        fr: 'Archi + BA + MEP + SSI + DQE',
        en: 'Arch + RC + MEP + Fire + BOQ',
      },
      image: 'assets/plans/plan-bonapriso-r3.jpg',
      popularRank: 7,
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
    {
      id: 'MD-NGD-082',
      title: {
        fr: 'Pavillon Ngaoundéré Pierre & BTC',
        en: 'Ngaoundéré Stone & CEB Pavilion',
      },
      typology: 'economique',
      surface: 82,
      length: 11,
      width: 9,
      bedrooms: 1,
      dominantMaterial: { fr: 'Pierre de taille & BTC', en: 'Cut Stone & CEB' },
      materials: ['btc', 'bois-bambou', 'ventilation'],
      price: 60000,
      pack: {
        fr: 'Plans archi + Structure + DQE',
        en: 'Arch Plans + Structure + BOQ',
      },
      image: 'assets/plans/plan-ngaoundere-pierre.jpg',
      popularRank: 8,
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
  ];

  // Cost per m² benchmarks (FCFA / m²) calibrated for Cameroon market
  const SIMULATOR_CONFIG = {
    baseRatePerSqm: {
      'plain-pied': 215000,
      r1: 245000,
      r2r3: 275000,
    },
    systemMultiplier: {
      parpaing: 1.0,
      btc: 0.91, // local material cost advantage on walling/envelope
      standing: 1.32,
    },
    locationMultiplier: {
      metropole: 1.06, // Yaoundé / Douala logistics & labor
      region: 0.94,
    },
    breakdownShares: {
      parpaing: { gros: 0.36, murs: 0.28, second: 0.36 },
      btc: { gros: 0.35, murs: 0.24, second: 0.41 },
      standing: { gros: 0.32, murs: 0.25, second: 0.43 },
    },
  };

  global.SIDICAM = global.SIDICAM || {};
  global.SIDICAM.data = {
    TYPOLOGIES,
    MATERIAL_TAGS,
    FLEXPLAN_OPTIONS,
    PLANS,
    SIMULATOR_CONFIG,
  };
})(window);
