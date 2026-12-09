/**
 * SIDI-CAM Back-Office — Registre QR Code & Vérificateur Mairie
 */
(function (global) {
  'use strict';

  const { useState, useMemo } = global.React;
  const { html, ENGINEERS_ONIGC, MODULE_NAMES, getValidationBadgeLabel } = global.SIDICAM_ADMIN;
  const qrLib = global.SIDICAM_QR;

  function QrCodeSvg({ code, orderId, size }) {
    const dim = size || 92;
    const quiet = 4;
    const targetUrl = useMemo(() => {
      if (qrLib && typeof qrLib.buildVerifyUrl === 'function') {
        return qrLib.buildVerifyUrl(code || '', undefined, orderId || '');
      }
      return String(code || '');
    }, [code, orderId]);

    const { viewSize, pathData } = useMemo(() => {
      if (!qrLib || typeof qrLib.generateQrMatrix !== 'function') {
        return { viewSize: 100, pathData: '' };
      }
      const qr = qrLib.generateQrMatrix(targetUrl, 'M');
      const paths = [];
      for (let r = 0; r < qr.size; r++) {
        let c = 0;
        while (c < qr.size) {
          if (!qr.modules[r][c]) {
            c++;
            continue;
          }
          const startC = c;
          while (c < qr.size && qr.modules[r][c]) c++;
          const runW = c - startC;
          paths.push(`M${startC + quiet},${r + quiet}h${runW}v1h-${runW}z`);
        }
      }
      return { viewSize: qr.size + quiet * 2, pathData: paths.join('') };
    }, [targetUrl]);

    return html`
      <svg
        viewBox=${`0 0 ${viewSize} ${viewSize}`}
        width=${dim}
        height=${dim}
        role="img"
        aria-label=${`QR Code ${code || ''}`}
        shapeRendering="crispEdges"
        className="bg-white border border-[#042e38]/20 rounded shrink-0"
      >
        <rect width=${viewSize} height=${viewSize} fill="#ffffff" />
        <path d=${pathData} fill="#042e38" />
      </svg>
    `;
  }

  function QrRegistryView({ projects }) {
    const [query, setQuery] = useState('');
    const certified = projects.filter((p) => p.onigcValidated || p.onacValidated);
    const match = query.trim()
      ? projects.find(
          (p) =>
            p.qrCodeId.toLowerCase().includes(query.trim().toLowerCase()) ||
            p.id.toLowerCase().includes(query.trim().toLowerCase())
        )
      : null;

    return html`
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
              AUTHENTICITÉ & PERMIS DE BÂTIR
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-[#042e38] uppercase mt-1">
              ${MODULE_NAMES.municipalityVerifier} · Registre QR Code
            </h1>
          </div>

          <a
            href="verify.html"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded bg-[#3d879b] text-white text-xs sm:text-sm font-semibold hover:bg-[#042e38] transition"
          >
            Ouvrir le portail public ${MODULE_NAMES.municipalityVerifier} ↗
          </a>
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
                <div className="mt-4 p-4 rounded-md bg-[#3d879b]/10 border border-[#3d879b] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <${QrCodeSvg} code=${match.qrCodeId} size=${96} />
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
                  <div className="flex flex-wrap gap-2">
                    <a
                      href=${`verify.html?qr=${encodeURIComponent(match.qrCodeId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded bg-[#042e38] text-white text-xs font-semibold hover:bg-[#3d879b]"
                    >
                      Fiche publique ↗
                    </a>
                    <a
                      href=${`verify.html?qr=${encodeURIComponent(match.qrCodeId)}&print=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded border border-[#042e38]/25 bg-white text-[#042e38] text-xs font-semibold hover:border-[#3d879b]"
                    >
                      🖨️ Imprimer PDF
                    </a>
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
              <div key=${proj.id} className="bg-white rounded-lg border border-[#042e38]/12 p-4 shadow-sm flex gap-4 items-start">
                <${QrCodeSvg} code=${proj.qrCodeId} size=${96} />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-xs text-[#3d879b]">${proj.qrCodeId}</div>
                  <div className="font-bold text-sm text-[#042e38] truncate">${proj.name}</div>
                  <div className="text-xs text-[#6e695e] mt-0.5">${proj.id} · ${proj.typology}</div>
                  <div className="text-[11px] text-[#333334] mt-1 font-medium">${eng.name}</div>
                  <div className="text-[11px] text-[#939598]">${eng.reg}</div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <a
                      href=${`verify.html?qr=${encodeURIComponent(proj.qrCodeId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded bg-[#042e38] text-white text-[11px] font-semibold hover:bg-[#3d879b]"
                    >
                      Vérifier ↗
                    </a>
                    <a
                      href=${`verify.html?qr=${encodeURIComponent(proj.qrCodeId)}&print=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded border border-[#042e38]/20 bg-[#f4f6f8] text-[#042e38] text-[11px] font-semibold hover:border-[#3d879b]"
                    >
                      🖨️ Certificat PDF
                    </a>
                  </div>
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
