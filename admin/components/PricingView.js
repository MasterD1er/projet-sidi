/**
 * SIDI-CAM Back-Office — Vue 4 : Référentiel Prix Matériaux & Zones FCFA
 * Master Design SARL — Yaoundé, Cameroun
 */
(function (global) {
  'use strict';

  const { useState, useEffect } = global.React;
  const {
    html,
    DualPrice,
    formatUSD,
    INITIAL_PRICING,
    SIMULATOR_DEFAULTS,
    GAMME_LABELS,
    MATRIX_CAPACITIES,
    DEFAULT_PRICING_MATRIX,
    CONSTRUCTIVE_SYSTEM_KEYS,
    DEFAULT_MATERIALS_RATIOS,
  } = global.SIDICAM_ADMIN;

  function PricingView({ pricing, pricingMatrix, materialsRatios, onUpdateMaterial, onUpdateZone, onSavePricingMatrix, onSaveMaterialsRatios, onResetPricing }) {
    const cal = SIMULATOR_DEFAULTS.adminCalibration;
    const [sampleSurface, setSampleSurface] = useState(cal.defaultSurface);
    const [matrixDraft, setMatrixDraft] = useState(() =>
      JSON.parse(JSON.stringify(pricingMatrix || DEFAULT_PRICING_MATRIX))
    );
    const [savingMatrix, setSavingMatrix] = useState(false);
    const [ratiosDraft, setRatiosDraft] = useState(() =>
      JSON.parse(JSON.stringify(materialsRatios || DEFAULT_MATERIALS_RATIOS))
    );
    const [savingRatios, setSavingRatios] = useState(false);

    useEffect(() => {
      if (pricingMatrix && pricingMatrix.grid) {
        setMatrixDraft(JSON.parse(JSON.stringify(pricingMatrix)));
      }
    }, [pricingMatrix]);

    useEffect(() => {
      if (materialsRatios && materialsRatios.bySystem) {
        setRatiosDraft(JSON.parse(JSON.stringify(materialsRatios)));
      }
    }, [materialsRatios]);

    function updateRatioCell(sysKey, field, val) {
      setRatiosDraft((prev) => {
        const next = JSON.parse(JSON.stringify(prev));
        if (!next.bySystem[sysKey]) next.bySystem[sysKey] = {};
        next.bySystem[sysKey][field] = Number(val) || 0;
        return next;
      });
    }

    async function handleSaveRatiosClick() {
      if (!onSaveMaterialsRatios) return;
      setSavingRatios(true);
      try {
        await onSaveMaterialsRatios(ratiosDraft);
      } finally {
        setSavingRatios(false);
      }
    }

    function updateMatrixCell(gamme, cap, val) {
      setMatrixDraft((prev) => {
        const next = JSON.parse(JSON.stringify(prev));
        if (!next.grid[gamme]) next.grid[gamme] = {};
        next.grid[gamme][cap] = Math.max(5000, Number(val) || 0);
        return next;
      });
    }

    async function handleSaveMatrixClick() {
      if (!onSavePricingMatrix) return;
      setSavingMatrix(true);
      try {
        await onSavePricingMatrix(matrixDraft);
      } finally {
        setSavingMatrix(false);
      }
    }

    const defPrice = (id) => (INITIAL_PRICING.materials.find((m) => m.id === id) || {}).price || 0;
    const ciment = pricing.materials.find((m) => m.id === 'ciment')?.price || defPrice('ciment');
    const acier = pricing.materials.find((m) => m.id === 'acier')?.price || defPrice('acier');
    const btc = pricing.materials.find((m) => m.id === 'btc')?.price || defPrice('btc');
    const laborPct = pricing.materials.find((m) => m.id === 'maindoeuvre')?.price || defPrice('maindoeuvre');

    // Indicative structural & masonry base cost per m² derived from centralized formula
    const baseMaterialsCost =
      sampleSurface *
      (cal.cementBagsPerSqm * ciment +
        cal.steelTonsPerSqm * acier +
        cal.btcUnitsPerSqm * btc +
        cal.miscPerSqm);
    const totalBaseEstimate = baseMaterialsCost * (1 + laborPct / 100);

    return html`
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
              BASE DE PRIX MARCHÉ CAMEROUN · SIMULATEUR & DQE
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-[#042e38] uppercase mt-1">
              Référentiel Prix & Simulateur FCFA
            </h1>
          </div>

          <button
            type="button"
            onClick=${onResetPricing}
            className="px-4 py-2 rounded border border-[#042e38]/25 bg-white text-xs font-semibold text-[#042e38] hover:border-[#3d879b]"
          >
            Réinitialiser les valeurs par défaut
          </button>
        </div>

        <!-- Materials Table -->
        <div className="bg-white rounded-lg border border-[#042e38]/12 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#042e38]/10">
            <h2 className="font-display text-lg text-[#042e38] uppercase">
              Prix unitaires des matériaux & main-d’œuvre
            </h2>
            <p className="text-xs text-[#6e695e]">
              Toute mise à jour recalibre instantanément les estimations budgétaires du back-office
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#f4f6f8] text-[#6e695e] text-xs uppercase border-b border-[#042e38]/10">
                  <th className="py-3 px-4">Matériau / Poste</th>
                  <th className="py-3 px-4">Unité</th>
                  <th className="py-3 px-4">Tarif de référence</th>
                  <th className="py-3 px-4">Observation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#042e38]/10">
                ${pricing.materials.map(
                  (mat) => html`
                    <tr key=${mat.id} className="hover:bg-[#f4f6f8]/60">
                      <td className="py-3 px-4 font-semibold text-[#042e38]">${mat.name}</td>
                      <td className="py-3 px-4 text-xs text-[#6e695e]">${mat.unit}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            step=${mat.isPercent ? '1' : '50'}
                            value=${mat.price}
                            onInput=${(e) => onUpdateMaterial(mat.id, Number(e.target.value) || 0)}
                            className="w-32 px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm font-semibold text-[#042e38] bg-white"
                          />
                          <span className="text-xs font-semibold text-[#3d879b]">
                            ${mat.isPercent ? '%' : 'FCFA'}
                          </span>
                          ${!mat.isPercent &&
                          html`<span className="text-[11px] font-medium text-[#6e695e] whitespace-nowrap">
                            (${formatUSD(mat.price)})
                          </span>`}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#6e695e]">${mat.note}</td>
                    </tr>
                  `
                )}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Regional Coefficients & Live Calibration -->
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 bg-white rounded-lg border border-[#042e38]/12 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-[#042e38]/10">
              <h2 className="font-display text-lg text-[#042e38] uppercase">
                Coefficients géographiques par zone
              </h2>
              <p className="text-xs text-[#6e695e]">
                Ajustement transport, disponibilité granulats et contraintes géotechniques
              </p>
            </div>
            <div className="divide-y divide-[#042e38]/10">
              ${pricing.zones.map(
                (z) => html`
                  <div key=${z.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-[#042e38]">${z.name}</div>
                      <div className="text-xs text-[#6e695e]">${z.transportNote}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="text-xs text-[#6e695e]">Coeff.</label>
                      <input
                        type="number"
                        min="0.7"
                        max="1.6"
                        step="0.01"
                        value=${z.coeff}
                        onInput=${(e) => onUpdateZone(z.id, Number(e.target.value) || 1)}
                        className="w-24 px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm font-display text-[#042e38]"
                      />
                    </div>
                  </div>
                `
              )}
            </div>
          </div>

          <!-- Quick Simulation Calibration Card -->
          <div className="bg-[#042e38] text-white rounded-lg p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
                TEST DE CALIBRATION LIVE
              </div>
              <h3 className="font-display text-xl uppercase mt-1">
                Impact sur le budget chantier
              </h3>
              <div className="mt-4">
                <label className="block text-xs text-white/75 mb-1">
                  Surface témoin (m²) : <strong>${sampleSurface} m²</strong>
                </label>
                <input
                  type="range"
                  min=${cal.minSurface}
                  max=${cal.maxSurface}
                  step=${cal.step}
                  value=${sampleSurface}
                  onInput=${(e) => setSampleSurface(Number(e.target.value))}
                  className="w-full accent-[#3d879b]"
                />
              </div>
              <div className="mt-4 space-y-2 border-t border-white/15 pt-4 text-xs">
                ${pricing.zones.map(
                  (z) => html`
                    <div key=${z.id} className="flex items-center justify-between gap-2">
                      <span className="text-white/80 truncate">${z.name}</span>
                      <span className="font-display text-sm text-white whitespace-nowrap">
                        <${DualPrice} amount=${totalBaseEstimate * z.coeff} light=${true} />
                      </span>
                    </div>
                  `
                )}
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-white/15 text-[11px] text-white/65">
              Base calculée avec ratio main-d’œuvre ${laborPct} % et matériaux locaux (BTC / ciment / acier).
            </div>
          </div>
        </div>

        <!-- AI Pricing Matrix (Gamme x Capacity) -->
        <div className="bg-white rounded-lg border border-[#042e38]/12 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#042e38]/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
                MATRICE TARIFAIRE IA · PRÉ-REMPLISSAGE ONGLET 6
              </div>
              <h2 className="font-display text-lg text-[#042e38] uppercase mt-0.5">
                Grille par Gamme &amp; Capacité (FCFA + USD)
              </h2>
              <p className="text-xs text-[#6e695e]">
                Utilisée automatiquement par l’Assistant IA pour calculer le Pack complet et la Note seule (~37 %)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-semibold text-[#042e38] flex items-center gap-2">
                <span>Bonus R+1 / Duplex :</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value=${matrixDraft.duplexBonusPercent ?? 18}
                  onInput=${(e) =>
                    setMatrixDraft((prev) =>
                      Object.assign({}, prev, { duplexBonusPercent: Number(e.target.value) || 0 })
                    )
                  }
                  className="w-16 px-2 py-1 rounded border border-[#042e38]/25 text-xs font-display text-[#042e38]"
                />
                <span>%</span>
              </label>
              <button
                type="button"
                disabled=${savingMatrix}
                onClick=${handleSaveMatrixClick}
                className="px-4 py-2 rounded bg-[#3d879b] text-white text-xs font-semibold hover:bg-[#042e38] transition disabled:opacity-60"
              >
                ${savingMatrix ? 'Enregistrement...' : 'Enregistrer la grille IA'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#f4f6f8] text-[#6e695e] text-xs uppercase border-b border-[#042e38]/10">
                  <th className="py-3 px-4">Gamme / Niveau</th>
                  ${MATRIX_CAPACITIES.map(
                    (cap) => html`<th key=${cap.id} className="py-3 px-4">${cap.label}</th>`
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#042e38]/10">
                ${Object.keys(GAMME_LABELS).map(
                  (gKey) => html`
                    <tr key=${gKey} className="hover:bg-[#f4f6f8]/60">
                      <td className="py-3 px-4 font-bold text-[#042e38]">${GAMME_LABELS[gKey]}</td>
                      ${MATRIX_CAPACITIES.map((cap) => {
                        const val = (matrixDraft.grid && matrixDraft.grid[gKey] && matrixDraft.grid[gKey][cap.id]) || 0;
                        return html`
                          <td key=${cap.id} className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                step="5000"
                                min="5000"
                                value=${val}
                                onInput=${(e) => updateMatrixCell(gKey, cap.id, e.target.value)}
                                className="w-28 px-2.5 py-1.5 rounded border border-[#042e38]/25 text-xs font-display text-[#042e38] bg-white"
                              />
                              <span className="text-[11px] font-semibold text-[#3d879b]">FCFA</span>
                            </div>
                            <div className="text-[10px] text-[#6e695e] mt-0.5">${formatUSD(val)}</div>
                          </td>
                        `;
                      })}
                    </tr>
                  `
                )}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Parametric Material Ratios (Auto DQE Estimator Tab 6) -->
        <div className="bg-white rounded-lg border border-[#042e38]/12 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#042e38]/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
                RATIOS PARAMÉTRIQUES DQE · ESTIMATION INSTANTANÉE ONGLET 6
              </div>
              <h2 className="font-display text-lg text-[#042e38] uppercase mt-0.5">
                Quantités Matériaux par m² selon Système Constructif
              </h2>
              <p className="text-xs text-[#6e695e]">
                Calcul 100 % côté client sans appel IA : ajuste Ciment, Acier HA, Blocs et Bois de charpente
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled=${savingRatios}
                onClick=${handleSaveRatiosClick}
                className="px-4 py-2 rounded bg-[#042e38] text-white text-xs font-semibold hover:bg-[#3d879b] transition disabled:opacity-60"
              >
                ${savingRatios ? 'Enregistrement...' : 'Enregistrer les ratios DQE'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#f4f6f8] text-[#6e695e] text-xs uppercase border-b border-[#042e38]/10">
                  <th className="py-3 px-4">Système</th>
                  <th className="py-3 px-4">Ciment (sacs/m²)</th>
                  <th className="py-3 px-4">Acier (kg/m²)</th>
                  <th className="py-3 px-4">Blocs (/m²)</th>
                  <th className="py-3 px-4">Sable (m³/m²)</th>
                  <th className="py-3 px-4">Gravier (m³/m²)</th>
                  <th className="py-3 px-4">Coeff Toiture</th>
                  <th className="py-3 px-4">Peinture (L/m²)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#042e38]/10">
                ${(CONSTRUCTIVE_SYSTEM_KEYS || ['BTC', 'PARPAINGS', 'BETON_ARME']).map((sysKey) => {
                  const row = (ratiosDraft.bySystem && ratiosDraft.bySystem[sysKey]) || {};
                  return html`
                    <tr key=${sysKey} className="hover:bg-[#f4f6f8]/60">
                      <td className="py-3 px-4 font-bold text-[#042e38]">${sysKey}</td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          step="0.1"
                          value=${row.ciment_sacs_50kg ?? 0}
                          onInput=${(e) => updateRatioCell(sysKey, 'ciment_sacs_50kg', e.target.value)}
                          className="w-20 px-2 py-1 rounded border border-[#042e38]/25 text-xs font-display text-[#042e38]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          step="1"
                          value=${row.acier_kg ?? 0}
                          onInput=${(e) => updateRatioCell(sysKey, 'acier_kg', e.target.value)}
                          className="w-20 px-2 py-1 rounded border border-[#042e38]/25 text-xs font-display text-[#042e38]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          step="0.5"
                          value=${row.blocs_unites ?? 0}
                          onInput=${(e) => updateRatioCell(sysKey, 'blocs_unites', e.target.value)}
                          className="w-20 px-2 py-1 rounded border border-[#042e38]/25 text-xs font-display text-[#042e38]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          step="0.02"
                          value=${row.sable_m3 ?? 0}
                          onInput=${(e) => updateRatioCell(sysKey, 'sable_m3', e.target.value)}
                          className="w-20 px-2 py-1 rounded border border-[#042e38]/25 text-xs font-display text-[#042e38]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          step="0.02"
                          value=${row.gravier_m3 ?? 0}
                          onInput=${(e) => updateRatioCell(sysKey, 'gravier_m3', e.target.value)}
                          className="w-20 px-2 py-1 rounded border border-[#042e38]/25 text-xs font-display text-[#042e38]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          step="0.05"
                          value=${row.toiture_coeff ?? 1.3}
                          onInput=${(e) => updateRatioCell(sysKey, 'toiture_coeff', e.target.value)}
                          className="w-20 px-2 py-1 rounded border border-[#042e38]/25 text-xs font-display text-[#042e38]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          step="0.05"
                          value=${row.peinture_litres ?? 0.9}
                          onInput=${(e) => updateRatioCell(sysKey, 'peinture_litres', e.target.value)}
                          className="w-20 px-2 py-1 rounded border border-[#042e38]/25 text-xs font-display text-[#042e38]"
                        />
                      </td>
                    </tr>
                  `;
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  global.SIDICAM_ADMIN.PricingView = PricingView;
})(window);
