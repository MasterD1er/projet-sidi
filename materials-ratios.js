/**
 * SIDI-CAM — Moteur de ratios matériaux clés (Gros Œuvre + Second Œuvre)
 * Calcul local instantané pour l'onglet 6 (Tarifs, DQE & FlexPlan) et le simulateur client.
 * Module universel UMD (compatible Node.js CommonJS + <script> navigateur).
 * Éditable par l'Admin via le Référentiel Prix & Simulateur.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SIDICAM_MATERIALS_RATIOS = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TYPOLOGY_MULTIPLIERS = {
    'Plain-pied': 1.0,
    'Économique': 0.95,
    'R+1': 1.15,
    Duplex: 1.15,
    'R+2': 1.25,
    'R+1 à R+3': 1.25,
  };

  const MATERIAL_RATIOS_PER_M2 = {
    BTC: {
      ciment_sacs_50kg: 3.5,
      acier_kg: 25,
      blocs_unites: 38,       // Briques de terre comprimée
      sable_m3: 0.34,
      gravier_m3: 0.38,
      toiture_coeff: 1.3,
      peinture_litres: 0.7,   // Souvent enduits réduits sur BTC apparente
      carrelage_coeff: 1.05,
      points_elec_par_m2: 0.4,
    },
    PARPAINGS: {
      ciment_sacs_50kg: 4.1,
      acier_kg: 31,
      blocs_unites: 12.5,     // Parpaings creux 15/20
      sable_m3: 0.42,
      gravier_m3: 0.47,
      toiture_coeff: 1.3,
      peinture_litres: 0.95,
      carrelage_coeff: 1.05,
      points_elec_par_m2: 0.4,
    },
    BETON_ARME: {
      ciment_sacs_50kg: 5.1,
      acier_kg: 46,
      blocs_unites: 9,        // Remplissage
      sable_m3: 0.5,
      gravier_m3: 0.62,
      toiture_coeff: 1.25,
      peinture_litres: 0.95,
      carrelage_coeff: 1.05,
      points_elec_par_m2: 0.45,
    },
  };

  const SYSTEM_RATIO_KEYS = ['BTC', 'PARPAINGS', 'BETON_ARME'];

  function resolveSystemRatioKey(systeme, typologie) {
    const s = String(systeme || '').toUpperCase();
    if (s === 'BTC' || s === 'PARPAINGS' || s === 'BETON_ARME') return s;
    if (s.includes('BTC') || s.includes('PIERRE')) return 'BTC';
    if (s.includes('BOIS') || s.includes('BAMBOU')) return 'BTC';
    if (s.includes('PARPAING') || s.includes('BÉTON') || s.includes('BETON')) {
      const t = String(typologie || '').toLowerCase();
      return t.includes('r+2') || t.includes('r+3') || t.includes('immeuble')
        ? 'BETON_ARME'
        : 'PARPAINGS';
    }
    return 'PARPAINGS';
  }

  /**
   * Calcule les quantités de matériaux clés à partir des onglets 1, 2 et 3.
   */
  function estimateKeyMaterials(
    {
      surfaceHabitable = 0,
      surfaceAnnexe = 0,
      length = 0,
      width = 0,
      typologie = 'Plain-pied',
      systeme = 'BTC',
      sallesDeau = 1,
      suitesParentales = 0,
    },
    customConfig
  ) {
    const rawHab = Number(surfaceHabitable) || 0;
    const footprint = Math.max(0, (Number(length) || 0) * (Number(width) || 0));
    const sHab = rawHab > 0 ? rawHab : footprint;
    const sAnn = Number(surfaceAnnexe) || 0;
    const surfaceEq = sHab + sAnn * 0.5;

    const ratiosMap =
      (customConfig && customConfig.bySystem) || MATERIAL_RATIOS_PER_M2;
    const sysKey = resolveSystemRatioKey(systeme, typologie);
    const base = ratiosMap[sysKey] || MATERIAL_RATIOS_PER_M2[sysKey] || MATERIAL_RATIOS_PER_M2.PARPAINGS;
    const mult = TYPOLOGY_MULTIPLIERS[typologie] || 1.0;

    const nbPiecesEau = Math.max(1, (Number(sallesDeau) || 0) + (Number(suitesParentales) || 0));

    const ciment = Math.ceil(surfaceEq * (Number(base.ciment_sacs_50kg) || 3.5) * mult);
    const acier = Math.ceil(surfaceEq * (Number(base.acier_kg) || 25) * mult);
    const blocs = Math.ceil(surfaceEq * (Number(base.blocs_unites) || 12.5));
    const sable = Number((surfaceEq * (Number(base.sable_m3) || 0.34) * mult).toFixed(1));
    const gravier = Number((surfaceEq * (Number(base.gravier_m3) || 0.38) * mult).toFixed(1));
    const toiture = Number(((sHab + sAnn) * (Number(base.toiture_coeff) || 1.3)).toFixed(1));
    const timberM3 = Math.max(0.5, Math.round(toiture * 0.032 * 2) / 2);

    return {
      // Gros œuvre (champs détaillés)
      ciment_sacs_50kg: ciment,
      acier_kg: acier,
      blocs_unites: blocs,
      sable_m3: sable,
      gravier_m3: gravier,
      toiture_m2: toiture,
      // Second œuvre
      carrelage_m2: Math.ceil(sHab * (Number(base.carrelage_coeff) || 1.05)),
      peinture_pots_25kg: Math.ceil((sHab * (Number(base.peinture_litres) || 0.95)) / 20),
      points_electriques: Math.ceil(sHab * (Number(base.points_elec_par_m2) || 0.4)),
      kits_plomberie_sanitaires: nbPiecesEau + 1,
      // Alias compatibles avec le modèle dqeQuantities existant
      cementBags: ciment,
      steelKg: acier,
      blocksCount: blocs,
      timberM3,
      source: 'ratio_auto',
    };
  }

  return {
    TYPOLOGY_MULTIPLIERS,
    MATERIAL_RATIOS_PER_M2,
    SYSTEM_RATIO_KEYS,
    resolveSystemRatioKey,
    estimateKeyMaterials,
  };
});
