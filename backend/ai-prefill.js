/**
 * SIDI-CAM — Moteur d'analyse & pré-remplissage IA pour fiches projets (Admin / ONIGC / ONAC)
 * Zéro dépendance externe : fonctionne 100 % hors-ligne via heuristiques architecturales
 * et peut exploiter GEMINI_API_KEY si configurée dans l'environnement.
 */
const plansData = require('../src/data/plansData');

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

function buildHeuristicSuggestion({ theme, instruction, files }) {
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

async function generateProjectPrefill(payload) {
  const input = {
    theme: THEME_POOLS[payload?.theme] ? payload.theme : 'fleuves',
    instruction: String(payload?.instruction || '').trim(),
    files: Array.isArray(payload?.files) ? payload.files : [],
  };
  const base = buildHeuristicSuggestion(input);
  return tryGeminiEnrichment(base, input);
}

module.exports = {
  THEME_POOLS,
  generateProjectPrefill,
};
