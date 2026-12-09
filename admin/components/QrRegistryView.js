/**
 * SIDI-CAM Back-Office — Registre QR Code & Vérificateur Mairie
 */
(function (global) {
  'use strict';

  const { useState } = global.React;
  const { html, ENGINEERS_ONIGC, MODULE_NAMES, getValidationBadgeLabel } = global.SIDICAM_ADMIN;

  function QrCodeSvg({ code, size }) {
    const dim = size || 92;
    // Deterministic decorative QR matrix seeded from code string
    const cells = [];
    let hash = 7;
    for (let i = 0; i < code.length; i++) hash = (hash * 31 + code.charCodeAt(i)) % 9973;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const isFinder = (r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3);
        const bit = isFinder ? true : ((hash + r * 17 + c * 29) % 3) !== 0;
        if (bit) {
          cells.push(html`<rect key=${`${r}-${c}`} x=${c * 10 + 5} y=${r * 10 + 5} width="8" height="8" fill="#042e38" />`);
        }
      }
    }
    return html`
      <svg viewBox="0 0 100 100" width=${dim} height=${dim} className="bg-white p-1 border border-[#042e38]/20 rounded">
        ${cells}
      </svg>
    `;
  }

  function QrRegistryView({ projects }) {
    const [query, setQuery] = useState('');
    const certified = projects.filter((p) => p.onigcValidated);
    const match = query.trim()
      ? projects.find(
          (p) =>
            p.qrCodeId.toLowerCase().includes(query.trim().toLowerCase()) ||
            p.id.toLowerCase().includes(query.trim().toLowerCase())
        )
      : null;

    return html`
      <div className="space-y-6">
        <div>
          <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
            AUTHENTICITÉ & PERMIS DE BÂTIR
          </div>
          <h1 className="font-display text-2xl sm:text-3xl text-[#042e38] uppercase mt-1">
            ${MODULE_NAMES.municipalityVerifier} · Registre QR Code
          </h1>
        </div>

        <!-- Simulator / Quick Verification -->
        <div className="bg-white rounded-lg border border-[#042e38]/15 p-5 shadow-sm">
          <label className="block text-sm font-bold text-[#042e38] mb-2">
            Vérifier un dossier présenté en Mairie (Code QR ou Référence)
          </label>
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              value=${query}
              onInput=${(e) => setQuery(e.target.value)}
              placeholder="Ex : SIDI-QR-2026-0115 ou MD-BTC-115"
              className="flex-1 min-w-[240px] px-3.5 py-2 rounded border border-[#042e38]/25 text-sm"
            />
            <button
              type="button"
              onClick=${() => setQuery('SIDI-QR-2026-0115')}
              className="px-4 py-2 rounded bg-[#042e38] text-white text-xs font-semibold hover:bg-[#3d879b]"
            >
              Tester MD-BTC-115
            </button>
          </div>

          ${query.trim() &&
          (match
            ? html`
                <div className="mt-4 p-4 rounded-md bg-[#3d879b]/10 border border-[#3d879b] flex flex-wrap items-center gap-4">
                  <${QrCodeSvg} code=${match.qrCodeId} size=${78} />
                  <div>
                    <div className="font-display text-sm text-[#042e38] uppercase">
                      ${match.onigcValidated || match.onacValidated
                        ? `CERTIFICAT AUTHENTIQUE · ${getValidationBadgeLabel(match, 'fr')}`
                        : `EN ATTENTE · ${MODULE_NAMES.onigcValidation} / ${MODULE_NAMES.onacValidation}`}
                    </div>
                    <div className="text-sm font-semibold text-[#333334] mt-0.5">
                      ${match.name} (${match.id}) — ${match.surfaceHabitable} m²
                    </div>
                    <div className="text-xs text-[#6e695e] mt-1">
                      Signataire : ${(ENGINEERS_ONIGC.find((e) => e.id === match.engineerId) || {}).name || '—'} · Normes : ${match.norms.join(', ')}
                    </div>
                  </div>
                </div>
              `
            : html`
                <div className="mt-4 p-3 rounded bg-[#6e695e]/10 text-xs text-[#333334]">
                  Aucun dossier correspondant trouvé dans le registre.
                </div>
              `)}
        </div>

        <!-- Registry Cards -->
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          ${certified.map((proj) => {
            const eng = ENGINEERS_ONIGC.find((e) => e.id === proj.engineerId) || ENGINEERS_ONIGC[0];
            return html`
              <div key=${proj.id} className="bg-white rounded-lg border border-[#042e38]/12 p-4 shadow-sm flex gap-4 items-center">
                <${QrCodeSvg} code=${proj.qrCodeId} size=${84} />
                <div className="min-w-0">
                  <div className="font-display text-xs text-[#3d879b]">${proj.qrCodeId}</div>
                  <div className="font-bold text-sm text-[#042e38] truncate">${proj.name}</div>
                  <div className="text-xs text-[#6e695e] mt-0.5">${proj.id} · ${proj.typology}</div>
                  <div className="text-[11px] text-[#333334] mt-1 font-medium">${eng.name}</div>
                  <div className="text-[11px] text-[#939598]">${eng.reg}</div>
                </div>
              </div>
            `;
          })}
        </div>
      </div>
    `;
  }

  global.SIDICAM_ADMIN.QrCodeSvg = QrCodeSvg;
  global.SIDICAM_ADMIN.QrRegistryView = QrRegistryView;
})(window);
