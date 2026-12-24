/**
 * SIDI-CAM — Moteur d'analyse & pré-remplissage IA pour fiches projets (Admin / ONIGC / ONAC)
 * Zéro dépendance externe : fonctionne 100 % hors-ligne via heuristiques architecturales
 * et peut exploiter GEMINI_API_KEY si configurée dans l'environnement.
 */
const plansData = require('../src/data/plansData');
const pricingConfig = require('../src/config/pricing');

const THEME_POOLS = {
  fleuves: {
    label: 'Fleuves & Rivières',
    words: ['Sanaga', 'Mfoundi', 'Wouri', 'Nyong', 'Bénoué', 'Dja', 'Logone', 'Moungo', 'Lom', 'Kadeï'],
  },
  montagnes: {
    label: 'Montagnes & Collines',
    words: ['Fako', 'Mandara', 'Manengouba', 'Bamboutos', 'Oku', 'Mbam', 'Nlonako', 'Mbankolo', 'Febe', 'Koupé'],
  },
  flore: {
    label: 'Flore & Forêts',
    words: ['Iroko', 'Moabi', 'Ayous', 'Azobé', 'Sapelli', 'Doussié', 'Movingui', 'Bubinga', 'Bambou', 'Canopée'],
  },
  libre: {
    label: 'Libre / Architectural',
    words: ['Horizon', 'Atrium', 'Belvédère', 'Sérénité', 'Épure', 'Émeraude', 'Patio', 'Terrasse', 'Soleil', 'Harmonie'],
  },
};

function detectTypology(text) {
  if (/\b(r\s*\+?\s*[2345]|immeuble|locatif|appartements?)\b/i.test(text)) return 'R+1 à R+3';
  if (/\b(duplex|r\s*\+?\s*1|etage|étage|villa\s+r1)\b/i.test(text)) return 'Duplex';
  if (/\b(eco|éco|economique|économique|compact|foyer|studio)\b/i.test(text)) return 'Économique';
  return 'Plain-pied';
}

function detectConstructiveSystem(text) {
  if (/\b(bois|bambou|timber|charpente)\b/i.test(text)) return 'Bois / Bambou';
  if (/\b(pierre|granit|basalte)\b/i.test(text)) return 'Pierre de taille';
  if (/\b(parpaing|agglo|b[ée]ton\s*arm[ée]|ba\b)\b/i.test(text)) return 'Parpaing / Béton armé';
  return 'BTC';
}

function detectFoundation(text, typology, system) {
  if (/\b(radier|mar[ée]cage|hydromorphe|nappe)\b/i.test(text)) {
    return 'Radier général (zone hydromorphe)';
  }
  if (typology === 'R+1 à R+3' || typology === 'Duplex' || system === 'Parpaing / Béton armé') {
    return 'Semelles isolées béton armé';
  }
  if (typology === 'Économique') {
    return 'Semelles filantes économiques';
  }
  if (system === 'Bois / Bambou') {
    return 'Plots béton & soubassement pierre';
  }
  return 'Semelles filantes & soubassement pierre';
}

function buildNameProposals(themeKey, typology, system, instruction) {
  const pool = THEME_POOLS[themeKey] || THEME_POOLS.fleuves;
  const prefix =
    typology === 'Duplex'
      ? 'Duplex'
      : typology === 'R+1 à R+3'
      ? 'Immeuble'
      : typology === 'Économique'
      ? 'Éco-Foyer'
      : 'Villa';

  const sysTag =
    system === 'BTC'
      ? 'BTC'
      : system === 'Bois / Bambou'
      ? 'Bois & Bambou'
      : system === 'Pierre de taille'
      ? 'Pierre & BTC'
      : 'Bioclimatique';

  const suffixes = [
    'Bioclimatique',
    sysTag,
    'Contemporain',
    'Patio',
    'Éco-Design',
    'Tropical',
    'Moderne',
    'Soleil',
    'Jardin',
    'Signature',
  ];

  // Extract a keyword from instruction if provided
  const cleanInstr = String(instruction || '').trim();
  const cityMatch = cleanInstr.match(/\b(Yaound[ée]|Douala|Kribi|Bafoussam|Dschang|Limb[ée]|Garoua|Ngaound[ée]r[ée]|Ebolowa|Soa|Bastos|Odza|Mimboman)\b/i);
  const city = cityMatch ? cityMatch[0] : '';

  return pool.words.slice(0, 10).map((word, idx) => {
    if (idx === 1 && city) return `${prefix} ${word} ${city}`;
    if (idx === 4 && typology === 'R+1 à R+3') return `${prefix} ${word} R+2`;
    if (idx === 7) return `Résidence ${word} ${sysTag}`;
    return `${prefix} ${word} ${suffixes[idx]}`;
  });
}

function classifyFiles(files) {
  let mainImage = '';
  const gallery3d = [];
  const blueprintFiles = [];

  const isImg = (f) =>
    /^image\//i.test(f.mimeType || '') || /\.(png|jpe?g|webp|svg|gif)$/i.test(f.name || f.url || '');
  const isBlueprintName = (name) =>
    /\b(plan|rdc|etage|étage|coupe|distrib|masse|cot[ée]|cad|dwg|dxf|pdf)\b/i.test(name || '');
  const isFacadeName = (name) =>
    /\b(facade|façade|avant|ext|vue|rendu|3d|persp|hero|principal)\b/i.test(name || '');

  const imageFiles = files.filter((f) => isImg(f) && f.url);
  const nonImageFiles = files.filter((f) => !isImg(f) && f.url);

  // Pick mainImage: prefer facade/front/3D image that is not a floorplan
  const preferredMain =
    imageFiles.find((f) => isFacadeName(f.name) && !/\b(rdc|etage|étage|distrib)\b/i.test(f.name)) ||
    imageFiles.find((f) => !/\b(rdc|etage|étage|distrib)\b/i.test(f.name)) ||
    imageFiles[0];

  if (preferredMain) {
    mainImage = preferredMain.url;
  }

  for (const f of imageFiles) {
    if (f.url === mainImage) continue;
    if (/\b(rdc|etage|étage|distrib|plan[-_ ]?masse|coupe)\b/i.test(f.name)) {
      blueprintFiles.push(f.url);
    } else {
      gallery3d.push(f.url);
    }
  }

  for (const f of nonImageFiles) {
    if (isBlueprintName(f.name) || /\.(pdf|dwg|dxf)$/i.test(f.name || f.url || '')) {
      blueprintFiles.push(f.url);
    }
  }

  return { mainImage, gallery3d, blueprintFiles };
}

function detectGamme(text, typology, constructiveSystem, surfaceHabitable) {
  if (/(^|[^a-zA-ZÀ-ÿ])(luxe|prestige|vip|haut\s*standing|villa\s*de\s*luxe|piscine|r\s*\+?\s*[2345]|immeuble)/i.test(text)) {
    return 'luxe';
  }
  if (/(^|[^a-zA-ZÀ-ÿ])(eco|éco|economique|économique|compact|essentiel|primo|foyer|abordable)/i.test(text) || typology === 'Économique') {
    return 'economique';
  }
  if (surfaceHabitable >= 220 || typology === 'R+1 à R+3') return 'luxe';
  if (surfaceHabitable <= 85 && constructiveSystem === 'BTC') return 'economique';
  return 'standard';
}

function buildHeuristicSuggestion({ theme, instruction, files, pricingMatrix }) {
  const safeFiles = Array.isArray(files) ? files : [];
  const combinedText = [
    String(instruction || ''),
    ...safeFiles.map((f) => `${f.name || ''} ${f.textSnippet || ''}`),
  ].join(' ');

  const typology = detectTypology(combinedText);
  const constructiveSystem = detectConstructiveSystem(combinedText);
  const foundationType = detectFoundation(combinedText, typology, constructiveSystem);

  // Extract explicit numbers if present in instruction/filenames
  const surfMatch = combinedText.match(/(\d{2,3})\s*m[²2]/i);
  const bedMatch = combinedText.match(/(\d)\s*(chambres?|ch\b|beds?)/i);

  const defaultSurface =
    typology === 'R+1 à R+3' ? 320 : typology === 'Duplex' ? 190 : typology === 'Économique' ? 75 : 120;
  const surfaceHabitable = surfMatch ? Math.max(40, Math.min(900, Number(surfMatch[1]))) : defaultSurface;
  const surfaceAnnexe = Math.round(surfaceHabitable * 0.18);

  const length = typology === 'R+1 à R+3' ? 17 : typology === 'Duplex' ? 15 : typology === 'Économique' ? 10 : 14;
  const width = typology === 'R+1 à R+3' ? 12 : typology === 'Duplex' ? 11 : typology === 'Économique' ? 8 : 10;
  const plotMinLength = length + 4;
  const plotMinWidth = width + 4;

  const bedrooms = bedMatch
    ? Math.max(1, Math.min(18, Number(bedMatch[1])))
    : typology === 'R+1 à R+3'
    ? 8
    : typology === 'Duplex'
    ? 4
    : typology === 'Économique'
    ? 2
    : 3;
  const suites = typology === 'Économique' ? 0 : 1;
  const bathrooms = typology === 'R+1 à R+3' ? 6 : typology === 'Duplex' ? 3 : typology === 'Économique' ? 1 : 2;
  const parking = typology === 'R+1 à R+3' ? 4 : typology === 'Économique' ? 1 : 2;

  const roofType =
    typology === 'Duplex' || typology === 'R+1 à R+3'
      ? 'Toiture terrasse + acrotères ventilés'
      : 'Toiture 2 pentes ventilée avec débords';

  const style =
    constructiveSystem === 'Bois / Bambou'
      ? 'Éco-tropical bois & bambou'
      : typology === 'R+1 à R+3'
      ? 'Urbain bioclimatique locatif'
      : typology === 'Économique'
      ? 'Compact évolutif'
      : 'Bioclimatique contemporain';

  const bioclimaticOptions = ['ventilation', 'debords'];
  if (constructiveSystem === 'BTC' || constructiveSystem === 'Pierre de taille' || /\bpatio\b/i.test(combinedText)) {
    bioclimaticOptions.push('inertie');
  }
  if (/\beau|pluie|citerne|r[ée]cup\b/i.test(combinedText) || typology === 'Plain-pied') {
    bioclimaticOptions.push('eau');
  }

  const badges = ['Validé ONIGC'];
  if (constructiveSystem === 'BTC') badges.push('BTC & Bois local');
  else if (constructiveSystem === 'Bois / Bambou') badges.push('Bois local & Bambou');
  else if (constructiveSystem === 'Pierre de taille') badges.push('Pierre de taille');
  else badges.push('Ventilation naturelle');

  const nameProposals = buildNameProposals(theme, typology, constructiveSystem, instruction);
  const media = classifyFiles(safeFiles);
  const gamme = detectGamme(combinedText, typology, constructiveSystem, surfaceHabitable);
  const matrixPrices = pricingConfig.computeMatrixPrice(pricingMatrix, gamme, bedrooms, typology);

  // Check if an explicit DQE file or explicit material quantities were provided
  const hasDqeFile = safeFiles.some(
    (f) => /\.(xlsx|xls|csv)$/i.test(f.name || '') || /\b(dqe|devis|quantitatif|boq)\b/i.test(f.name || '')
  );
  const cimMatch = combinedText.match(/(\d{2,4})\s*(?:sacs?\s*(?:de\s*)?ciment|ciment)/i);
  const steelMatch = combinedText.match(/(\d{3,5})\s*(?:kg\s*(?:d['’]?\s*)?acier|acier)/i);
  const blockMatch = combinedText.match(/(\d{3,5})\s*(?:blocs?|btc|parpaings?)/i);
  const timberMatch = combinedText.match(/(\d+(?:[.,]\d+)?)\s*m[³3]\s*(?:de\s*)?bois/i);

  let dqeQuantities = null;
  let dqeSource = 'ratio_auto';
  if (hasDqeFile || cimMatch || steelMatch || blockMatch || timberMatch) {
    if (cimMatch || steelMatch || blockMatch || timberMatch) {
      dqeQuantities = {
        cementBags: cimMatch ? Number(cimMatch[1]) : 0,
        steelKg: steelMatch ? Number(steelMatch[1]) : 0,
        blocksCount: blockMatch ? Number(blockMatch[1]) : 0,
        timberM3: timberMatch ? Number(String(timberMatch[1]).replace(',', '.')) : 0,
      };
      dqeSource = 'dqe_ai';
    }
  }

  return {
    source: 'heuristic',
    nameProposals,
    proposed: {
      name: nameProposals[0],
      typology,
      style,
      badges,
      surfaceHabitable,
      surfaceAnnexe,
      roofType,
      length,
      width,
      plotMinLength,
      plotMinWidth,
      bedrooms,
      suites,
      bathrooms,
      parking,
      constructiveSystem,
      foundationType,
      bioclimaticOptions,
      gamme: matrixPrices.gamme,
      priceFullPack: matrixPrices.priceFullPack,
      priceCalcOnly: matrixPrices.priceCalcOnly,
      priceArchiOnly: matrixPrices.priceArchiOnly,
      dqeQuantities,
      dqeSource,
    },
    media,
  };
}

async function tryGeminiEnrichment(baseResult, { theme, instruction, files }) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return baseResult;

  const themeLabel = (THEME_POOLS[theme] && THEME_POOLS[theme].label) || THEME_POOLS.fleuves.label;
  const fileSummary = (files || []).map((f) => `- ${f.name} (${f.mimeType || 'file'})`).join('\n');

  const prompt = [
    'Tu es un architecte senior camerounais (Master Design SARL, Yaoundé).',
    `Thème demandé pour le nom du plan : "${themeLabel}".`,
    instruction ? `Consigne utilisateur : "${instruction}".` : '',
    `Fichiers importés :\n${fileSummary || '- Aucun fichier'}`,
    'Retourne STRICTEMENT un objet JSON valide (sans markdown) avec :',
    '- "nameProposals": tableau de 10 noms de plans originaux respectant le thème choisi,',
    `- "typology": une valeur parmi ${JSON.stringify(plansData.TYPOLOGIES.map((t) => t.adminValue))},`,
    '- "style": chaîne courte (ex: "Bioclimatique contemporain"),',
    '- "badges": tableau de 2 à 3 badges courts,',
    '- "surfaceHabitable", "surfaceAnnexe", "length", "width", "plotMinLength", "plotMinWidth", "bedrooms", "suites", "bathrooms", "parking" (nombres),',
    '- "roofType": chaîne courte,',
    `- "constructiveSystem": une valeur parmi ${JSON.stringify(plansData.CONSTRUCTIVE_SYSTEMS.map((c) => c.value))},`,
    `- "foundationType": une valeur parmi ${JSON.stringify(plansData.FOUNDATION_TYPES)},`,
    `- "bioclimaticOptions": sous-ensemble de ${JSON.stringify(plansData.BIOCLIMATIC_CHOICES.map((b) => b.id))}.`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.5, responseMimeType: 'application/json' },
        }),
      }
    );
    clearTimeout(timer);
    if (!res.ok) return baseResult;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText);

    const validTypologies = new Set(plansData.TYPOLOGIES.map((t) => t.adminValue));
    const validSystems = new Set(plansData.CONSTRUCTIVE_SYSTEMS.map((c) => c.value));
    const validFoundations = new Set(plansData.FOUNDATION_TYPES);
    const validBio = new Set(plansData.BIOCLIMATIC_CHOICES.map((b) => b.id));

    const names = Array.isArray(parsed.nameProposals) && parsed.nameProposals.length >= 5
      ? parsed.nameProposals.slice(0, 10).map((s) => String(s).trim()).filter(Boolean)
      : baseResult.nameProposals;

    return {
      source: 'gemini',
      nameProposals: names,
      proposed: {
        name: names[0] || baseResult.proposed.name,
        typology: validTypologies.has(parsed.typology) ? parsed.typology : baseResult.proposed.typology,
        style: String(parsed.style || baseResult.proposed.style).trim(),
        badges: Array.isArray(parsed.badges) && parsed.badges.length > 0
          ? parsed.badges.slice(0, 4).map((b) => String(b).trim()).filter(Boolean)
          : baseResult.proposed.badges,
        surfaceHabitable: Number(parsed.surfaceHabitable) || baseResult.proposed.surfaceHabitable,
        surfaceAnnexe: Number(parsed.surfaceAnnexe) >= 0 ? Number(parsed.surfaceAnnexe) : baseResult.proposed.surfaceAnnexe,
        roofType: String(parsed.roofType || baseResult.proposed.roofType).trim(),
        length: Number(parsed.length) || baseResult.proposed.length,
        width: Number(parsed.width) || baseResult.proposed.width,
        plotMinLength: Number(parsed.plotMinLength) || baseResult.proposed.plotMinLength,
        plotMinWidth: Number(parsed.plotMinWidth) || baseResult.proposed.plotMinWidth,
        bedrooms: Number(parsed.bedrooms) >= 0 ? Number(parsed.bedrooms) : baseResult.proposed.bedrooms,
        suites: Number(parsed.suites) >= 0 ? Number(parsed.suites) : baseResult.proposed.suites,
        bathrooms: Number(parsed.bathrooms) >= 0 ? Number(parsed.bathrooms) : baseResult.proposed.bathrooms,
        parking: Number(parsed.parking) >= 0 ? Number(parsed.parking) : baseResult.proposed.parking,
        constructiveSystem: validSystems.has(parsed.constructiveSystem)
          ? parsed.constructiveSystem
          : baseResult.proposed.constructiveSystem,
        foundationType: validFoundations.has(parsed.foundationType)
          ? parsed.foundationType
          : baseResult.proposed.foundationType,
        bioclimaticOptions: Array.isArray(parsed.bioclimaticOptions)
          ? parsed.bioclimaticOptions.filter((id) => validBio.has(id))
          : baseResult.proposed.bioclimaticOptions,
      },
      media: baseResult.media,
    };
  } catch (_) {
    return baseResult;
  }
}

async function generateProjectPrefill(payload, pricingMatrix) {
  const input = {
    theme: THEME_POOLS[payload?.theme] ? payload.theme : 'fleuves',
    instruction: String(payload?.instruction || '').trim(),
    files: Array.isArray(payload?.files) ? payload.files : [],
    pricingMatrix: pricingMatrix || pricingConfig.DEFAULT_PRICING_MATRIX,
  };
  const base = buildHeuristicSuggestion(input);
  const enriched = await tryGeminiEnrichment(base, input);
  // Ensure matrix pricing stays synchronized with final proposed gamme/bedrooms/typology
  if (enriched && enriched.proposed) {
    const mp = pricingConfig.computeMatrixPrice(
      input.pricingMatrix,
      enriched.proposed.gamme || base.proposed.gamme,
      enriched.proposed.bedrooms,
      enriched.proposed.typology
    );
    enriched.proposed.gamme = mp.gamme;
    enriched.proposed.priceFullPack = mp.priceFullPack;
    enriched.proposed.priceCalcOnly = mp.priceCalcOnly;
    enriched.proposed.priceArchiOnly = mp.priceArchiOnly;
  }
  return enriched;
}

const MONTHS_FR = {
  janvier: 1, janv: 1, jan: 1,
  fevrier: 2, février: 2, fev: 2, fév: 2,
  mars: 3, mar: 3,
  avril: 4, avr: 4,
  mai: 5,
  juin: 6,
  juillet: 7, juil: 7,
  aout: 8, août: 8,
  septembre: 9, sept: 9, sep: 9,
  octobre: 10, oct: 10,
  novembre: 11, nov: 11,
  decembre: 12, décembre: 12, dec: 12, déc: 12,
};

function parsePromotionCommand(commandText, projects) {
  const raw = String(commandText || '').trim();
  const low = raw.toLowerCase();
  const list = Array.isArray(projects) ? projects : [];

  if (/\b(d[ée]sactiv|annul|stop|retir|revenir\s+aux\s+prix\s+normaux)\b/i.test(low)) {
    return {
      action: 'deactivate',
      summary: 'Désactiver toutes les promotions actives et revenir aux tarifs d’origine.',
      affectedCount: list.filter((p) => p.status === 'publie').length,
    };
  }

  // Extract discount percentage (e.g., "20 %", "-15%", "baisse de 25%")
  const pctMatch = raw.match(/(?:-|de\s+|à\s+)?(\d{1,2})\s*%/i) || raw.match(/\b(\d{1,2})\s*pour\s*cent/i);
  const pourcentage_remise = pctMatch ? Math.min(80, Math.max(1, Number(pctMatch[1]))) : 15;

  // Target gamme
  let gamme_cible = 'all';
  if (/\b(gamme\s*)?([ée]conomique|essentiel)\b/i.test(low)) gamme_cible = 'economique';
  else if (/\b(gamme\s*)?(standard|confort)\b/i.test(low)) gamme_cible = 'standard';
  else if (/\b(gamme\s*)?(luxe|vip|prestige)\b/i.test(low)) gamme_cible = 'luxe';

  // Event name
  let nom_evenement = 'Campagne Promotionnelle SIDI-CAM';
  let code_promo = `PROMO${pourcentage_remise}`;
  if (/black\s*friday/i.test(low)) {
    nom_evenement = 'Black Friday';
    code_promo = `BF${pourcentage_remise}`;
  } else if (/prime\s*days?/i.test(low)) {
    nom_evenement = 'Prime Days';
    code_promo = `PRIME${pourcentage_remise}`;
  } else if (/no[ëe]l|fin\s*d['’]ann[ée]e/i.test(low)) {
    nom_evenement = 'Fêtes de Fin d’Année / Noël';
    code_promo = `NOEL${pourcentage_remise}`;
  } else if (/jeunesse|11\s*f[ée]v/i.test(low)) {
    nom_evenement = 'Fête de la Jeunesse';
    code_promo = `JEUNE${pourcentage_remise}`;
  } else if (/20\s*mai|f[êe]te\s*nationale/i.test(low)) {
    nom_evenement = 'Fête Nationale (20 mai)';
    code_promo = `CAM${pourcentage_remise}`;
  } else if (/saint[\s-]*valentin/i.test(low)) {
    nom_evenement = 'Saint-Valentin';
    code_promo = `COUPLE${pourcentage_remise}`;
  } else if (/rentr[ée]e/i.test(low)) {
    nom_evenement = 'Rentrée Architecturale';
    code_promo = `RENTREE${pourcentage_remise}`;
  } else if (/saison\s*s[èe]che/i.test(low)) {
    nom_evenement = 'Lancement Saison Sèche';
    code_promo = `CHANTIER${pourcentage_remise}`;
  } else {
    const pourMatch = raw.match(/pour\s+(?:le|la|les|l['’])?\s*([A-Za-zÀ-ÿ0-9\s-]{3,40}?)(?:\s+du\s+|\s+jusqu|$)/i);
    if (pourMatch && pourMatch[1]) {
      nom_evenement = pourMatch[1].trim();
    }
  }

  // Date range extraction: "du 25 au 30 novembre" or "du 10 juillet au 16 juillet"
  const now = new Date();
  const year = now.getFullYear();
  const pad = (n) => String(n).padStart(2, '0');
  let date_debut = `${year}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const endDefault = new Date(now.getTime() + 7 * 24 * 3600 * 1000);
  let date_fin = `${endDefault.getFullYear()}-${pad(endDefault.getMonth() + 1)}-${pad(endDefault.getDate())}`;

  const sameMonthRange = raw.match(/du\s+(\d{1,2})\s+au\s+(\d{1,2})\s+([a-zA-Zéûôîàç]+)/i);
  const crossMonthRange = raw.match(/du\s+(\d{1,2})\s+([a-zA-Zéûôîàç]+)\s+au\s+(\d{1,2})\s+([a-zA-Zéûôîàç]+)/i);

  if (crossMonthRange) {
    const m1 = MONTHS_FR[crossMonthRange[2].toLowerCase()];
    const m2 = MONTHS_FR[crossMonthRange[4].toLowerCase()];
    if (m1 && m2) {
      date_debut = `${year}-${pad(m1)}-${pad(Number(crossMonthRange[1]))}`;
      date_fin = `${year}-${pad(m2)}-${pad(Number(crossMonthRange[3]))}`;
    }
  } else if (sameMonthRange) {
    const m = MONTHS_FR[sameMonthRange[3].toLowerCase()];
    if (m) {
      date_debut = `${year}-${pad(m)}-${pad(Number(sameMonthRange[1]))}`;
      date_fin = `${year}-${pad(m)}-${pad(Number(sameMonthRange[2]))}`;
    }
  }

  const published = list.filter((p) => p.status === 'publie');
  const affectedCount = published.filter((p) => {
    if (gamme_cible === 'all') return true;
    return pricingConfig.classifyPlanGamme(p) === gamme_cible;
  }).length;

  const gammeText =
    gamme_cible === 'all'
      ? 'tout le catalogue publié'
      : `la gamme ${pricingConfig.GAMME_LABELS[gamme_cible] || gamme_cible}`;

  return {
    action: 'apply',
    nom_evenement,
    code_promo,
    pourcentage_remise,
    gamme_cible,
    date_debut,
    date_fin,
    affectedCount,
    summary: `Appliquer -${pourcentage_remise} % sur ${affectedCount} plan(s) (${gammeText}) pour « ${nom_evenement} » du ${date_debut} au ${date_fin}.`,
  };
}

module.exports = {
  THEME_POOLS,
  generateProjectPrefill,
  parsePromotionCommand,
};
