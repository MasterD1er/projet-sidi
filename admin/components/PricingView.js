/**
 * SIDI-CAM Back-Office — Vue 4 : Référentiel Prix Matériaux & Zones FCFA
 * Master Design SARL — Yaoundé, Cameroun
 */
(function (global) {
  'use strict';

  const { useState } = global.React;
  const { html, formatFCFA } = global.SIDICAM_ADMIN;

  function PricingView({ pricing, onUpdateMaterial, onUpdateZone, onResetPricing }) {
    const [sampleSurface, setSampleSurface] = useState(115);

    const ciment = pricing.materials.find((m) => m.id === 'ciment')?.price || 5200;
    const acier = pricing.materials.find((m) => m.id === 'acier')?.price || 685000;
    const btc = pricing.materials.find((m) => m.id === 'btc')?.price || 240;
    const laborPct = pricing.materials.find((m) => m.id === 'maindoeuvre')?.price || 34;

    // Indicative structural & masonry base cost per m² derived from live material prices
    const baseMaterialsCost =
      sampleSurface * (1.8 * ciment + 0.012 * acier + 35 * btc + 28000);
    const totalBaseEstimate = baseMaterialsCost * (1 + laborPct / 100);

    return html`
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
              BASE DE PRIX MARCHÉ CAMEROUN · SIMULATEUR &amp; DQE
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-[#042e38] uppercase mt-1">
              Référentiel Prix &amp; Simulateur FCFA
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
              Prix unitaires des matériaux &amp; main-d’œuvre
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
                  min="60"
                  max="360"
                  step="5"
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
                        ${formatFCFA(totalBaseEstimate * z.coeff)}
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
      </div>
    `;
  }

  global.SIDICAM_ADMIN.PricingView = PricingView;
})(window);
