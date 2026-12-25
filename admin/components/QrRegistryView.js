/**
 * SIDI-CAM Back-Office — Vérificateur Mairie, Registre QR Code ISO & Journal d'Audit Municipal
 * Charte Master Design SARL : #042e38, #3d879b, #6e695e, #939598, #333334, #ffffff
 */
(function (global) {
  'use strict';

  const { useState, useMemo, useEffect } = global.React;
  const {
    html,
    ENGINEERS_ONIGC,
    MODULE_NAMES,
    MUNICIPALITY_VERDICTS,
    getValidationBadgeLabel,
    enrichFcfaText,
  } = global.SIDICAM_ADMIN;
  const qrLib = global.SIDICAM_QR;

  let qrReactClipCounter = 0;

  function ensurePermisViewLoaded() {
    if (global.SIDICAM_ADMIN && global.SIDICAM_ADMIN.PermisView) {
      return Promise.resolve(global.SIDICAM_ADMIN.PermisView);
    }
    if (global.__sidiPermisViewPromise) return global.__sidiPermisViewPromise;

    global.__sidiPermisViewPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'admin/components/PermisView.js';
      script.async = true;
      script.onload = () => {
        if (global.SIDICAM_ADMIN && global.SIDICAM_ADMIN.PermisView) {
          resolve(global.SIDICAM_ADMIN.PermisView);
        } else {
          reject(new Error('Module PermisView introuvable après chargement.'));
        }
      };
      script.onerror = () => reject(new Error('Impossible de charger admin/components/PermisView.js.'));
      document.body.appendChild(script);
    });
    return global.__sidiPermisViewPromise;
  }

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
      const qr = qrLib.generateQrMatrix(targetUrl, 'H');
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

    const clipId = useMemo(() => `sidiAdminQrLogo_${++qrReactClipCounter}`, []);
    const center = viewSize / 2;
    const logoRadius = viewSize * 0.105;
    const padRadius = logoRadius + viewSize * 0.025;
    const imgSize = logoRadius * 2.26;
    const logoHref = (qrLib && qrLib.BRAND_LOGO_URL) || 'public/logo-master-design-3d.jpg';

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
        <defs>
          <clipPath id=${clipId}>
            <circle cx=${center} cy=${center} r=${logoRadius} />
          </clipPath>
        </defs>
        <rect width=${viewSize} height=${viewSize} fill="#ffffff" />
        <path d=${pathData} fill="#042e38" />
        <circle cx=${center} cy=${center} r=${padRadius} fill="#ffffff" />
        <image
          href=${logoHref}
          x=${center - imgSize / 2}
          y=${center - imgSize / 2}
          width=${imgSize}
          height=${imgSize}
          preserveAspectRatio="xMidYMid slice"
          clipPath=${`url(#${clipId})`}
        />
      </svg>
    `;
  }

  function formatDateTime(iso) {
    try {
      return new Date(iso).toLocaleString('fr-FR', {
        dateStyle: 'short',
        timeStyle: 'short',
      });
    } catch (_) {
      return String(iso || '');
    }
  }

  function verdictBadgeClass(verdict) {
    if (verdict === 'Conforme') {
      return 'bg-[#3d879b] text-white';
    }
    if (verdict === 'Réserve technique') {
      return 'bg-[#6e695e]/15 text-[#042e38] border border-[#6e695e]/40';
    }
    return 'bg-[#042e38] text-white';
  }

  function QrRegistryView({ projects, orders, validators, municipalityChecks, currentUser, onRecordCheck }) {
    const safeProjects = Array.isArray(projects) ? projects : [];
    const safeOrders = Array.isArray(orders) ? orders : [];
    const safeChecks = Array.isArray(municipalityChecks) ? municipalityChecks : [];
    const validatorList = Array.isArray(validators) && validators.length > 0 ? validators : ENGINEERS_ONIGC;
    const verdicts = Array.isArray(MUNICIPALITY_VERDICTS) && MUNICIPALITY_VERDICTS.length
      ? MUNICIPALITY_VERDICTS
      : ['Conforme', 'Réserve technique', 'Anomalie / Rejet'];

    const defaultMunicipality =
      (currentUser && currentUser.role === 'mairie' && currentUser.onigcReg) ||
      'Mairie de Yaoundé 5e';

    const [query, setQuery] = useState('');
    const [verdictFilter, setVerdictFilter] = useState('all');
    const [municipality, setMunicipality] = useState(defaultMunicipality);
    const [permitRef, setPermitRef] = useState('');
    const [applicantName, setApplicantName] = useState('');
    const [verdict, setVerdict] = useState(verdicts[0]);
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const [subTab, setSubTab] = useState('audit');
    const [permisReady, setPermisReady] = useState(Boolean(global.SIDICAM_ADMIN && global.SIDICAM_ADMIN.PermisView));
    const [permisError, setPermisError] = useState('');

    useEffect(() => {
      if (subTab !== 'permis' || permisReady) return;
      let cancelled = false;
      setPermisError('');
      ensurePermisViewLoaded()
        .then(() => {
          if (!cancelled) setPermisReady(true);
        })
        .catch((err) => {
          if (!cancelled) setPermisError(err.message || 'Erreur de chargement du module Permis.');
        });
      return () => {
        cancelled = true;
      };
    }, [subTab, permisReady]);

    const certified = safeProjects.filter((p) => p.onigcValidated || p.onacValidated);

    const lookupResult = useMemo(() => {
      const q = query.trim().toLowerCase();
      if (!q) return null;

      // 1. Chercher d'abord une commande (CMD-...)
      const orderMatch = safeOrders.find((o) => o.id.toLowerCase() === q || o.id.toLowerCase().includes(q));
      if (orderMatch) {
        const linkedProj = safeProjects.find((p) => p.id.toLowerCase() === String(orderMatch.planId || '').toLowerCase());
        if (linkedProj) {
          return { project: linkedProj, order: orderMatch };
        }
      }

      // 2. Sinon chercher un modèle par Code QR ou Référence
      const projMatch = safeProjects.find(
        (p) =>
          p.qrCodeId.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q)
      );
      if (projMatch) {
        return { project: projMatch, order: null };
      }
      return null;
    }, [query, safeProjects, safeOrders]);

    useEffect(() => {
      if (lookupResult && lookupResult.order && lookupResult.order.client) {
        setApplicantName(lookupResult.order.client);
      } else {
        setApplicantName('');
      }
      setFormError('');
    }, [lookupResult && lookupResult.project.id, lookupResult && lookupResult.order && lookupResult.order.id]);

    const existingOrderChecks = useMemo(() => {
      if (!lookupResult || !lookupResult.order) return [];
      const oid = lookupResult.order.id.toLowerCase();
      return safeChecks.filter((c) => String(c.orderId || '').toLowerCase() === oid);
    }, [lookupResult, safeChecks]);

    const existingPermitsForOrder = useMemo(() => {
      return Array.from(
        new Set(
          existingOrderChecks
            .map((c) => String(c.permitRef || '').trim())
            .filter(Boolean)
        )
      );
    }, [existingOrderChecks]);

    const duplicateRisk =
      existingPermitsForOrder.length > 0 &&
      permitRef.trim() &&
      !existingPermitsForOrder.some((p) => p.toLowerCase() === permitRef.trim().toLowerCase());

    async function handleSubmitCheck(e) {
      e.preventDefault();
      if (!lookupResult || typeof onRecordCheck !== 'function') return;
      setSubmitting(true);
      setFormError('');
      try {
        await onRecordCheck({
          qrCodeId: lookupResult.project.qrCodeId,
          projectId: lookupResult.project.id,
          orderId: lookupResult.order ? lookupResult.order.id : '',
          municipality: municipality.trim() || defaultMunicipality,
          permitRef: permitRef.trim(),
          applicantName: applicantName.trim(),
          verdict,
          notes: notes.trim(),
        });
        setPermitRef('');
        setNotes('');
      } catch (err) {
        setFormError(err.message || 'Impossible d’enregistrer ce contrôle.');
      } finally {
        setSubmitting(false);
      }
    }

    const filteredChecks =
      verdictFilter === 'all'
        ? safeChecks
        : safeChecks.filter((c) => c.verdict === verdictFilter);

    const kpis = {
      total: safeChecks.length,
      conforme: safeChecks.filter((c) => c.verdict === 'Conforme').length,
      reserves: safeChecks.filter((c) => c.verdict !== 'Conforme').length,
      distinctProjects: new Set(safeChecks.map((c) => c.projectId)).size,
    };

    const isMairieUser = currentUser && currentUser.role === 'mairie';

    return html`
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
              ${isMairieUser ? `ESPACE AGENT MAIRIE · ${defaultMunicipality.toUpperCase()}` : 'AUTHENTICITÉ & PERMIS DE BÂTIR'}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-[#042e38] uppercase mt-1">
              ${MODULE_NAMES.municipalityVerifier} · Contrôle QR & Journal d’Audit
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href="/api/municipality/checks/export.csv"
              className="px-3.5 py-2 rounded border border-[#042e38]/25 bg-white text-[#042e38] text-xs sm:text-sm font-semibold hover:border-[#3d879b] transition"
            >
              ⬇ Exporter le journal (CSV)
            </a>
            <a
              href="verify.html"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded bg-[#3d879b] text-white text-xs sm:text-sm font-semibold hover:bg-[#042e38] transition"
            >
              Portail public ${MODULE_NAMES.municipalityVerifier} ↗
            </a>
          </div>
        </div>

        <!-- Sélecteur d'onglet : Contrôle QR vs Dossiers Permis (lazy-loaded) -->
        <div className="flex flex-wrap gap-2 border-b border-[#042e38]/15 pb-3">
          <button
            type="button"
            onClick=${() => setSubTab('audit')}
            className=${`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition ${
              subTab === 'audit'
                ? 'bg-[#042e38] text-white'
                : 'bg-white border border-[#042e38]/20 text-[#042e38] hover:border-[#3d879b]'
            }`}
          >
            🛡️ Registre QR & Contrôle Mairie
          </button>
          <button
            type="button"
            onClick=${() => setSubTab('permis')}
            className=${`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition ${
              subTab === 'permis'
                ? 'bg-[#3d879b] text-white'
                : 'bg-white border border-[#042e38]/20 text-[#042e38] hover:border-[#3d879b]'
            }`}
          >
            📋 Dossiers Permis (Implanter / Bâtir) & SIG
          </button>
        </div>

        ${subTab === 'permis' &&
        (permisError
          ? html`<div className="p-4 rounded bg-red-50 border border-red-200 text-xs text-red-800">${permisError}</div>`
          : permisReady && global.SIDICAM_ADMIN && global.SIDICAM_ADMIN.PermisView
            ? html`<${global.SIDICAM_ADMIN.PermisView} projects=${safeProjects} currentUser=${currentUser} />`
            : html`<div className="bg-white rounded-lg border border-[#042e38]/15 p-6 text-sm text-[#6e695e]">
                Chargement du module Dossiers Permis…
              </div>`)}

        ${subTab === 'audit' &&
        html`
          <div className="space-y-6">
        <!-- KPIs Contrôles Municipaux -->
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-lg border border-[#042e38]/12 p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-[#6e695e]">Contrôles enregistrés</div>
            <div className="font-display text-2xl text-[#042e38] mt-1">${kpis.total}</div>
          </div>
          <div className="bg-white rounded-lg border border-[#3d879b]/35 p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-[#3d879b]">Dossiers Conformes</div>
            <div className="font-display text-2xl text-[#042e38] mt-1">${kpis.conforme}</div>
          </div>
          <div className="bg-white rounded-lg border border-[#042e38]/12 p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-[#6e695e]">Réserves / Anomalies</div>
            <div className="font-display text-2xl text-[#042e38] mt-1">${kpis.reserves}</div>
          </div>
          <div className="bg-white rounded-lg border border-[#042e38]/12 p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-[#6e695e]">Modèles vérifiés</div>
            <div className="font-display text-2xl text-[#042e38] mt-1">${kpis.distinctProjects} / ${certified.length}</div>
          </div>
        </div>

        <!-- Guichet de Vérification & Enregistrement de Contrôle -->
        <div className="bg-white rounded-lg border border-[#042e38]/15 p-5 shadow-sm">
          <label className="block text-sm font-bold text-[#042e38] mb-2">
            Vérifier un dossier présenté au guichet Mairie (Code QR, Référence Plan ou Commande Client)
          </label>
          <div className="flex flex-wrap gap-2.5">
            <input
              type="text"
              value=${query}
              onInput=${(e) => setQuery(e.target.value)}
              placeholder="Ex : SIDI-QR-2026-0128, MD-MIMB-001 ou CMD-2026-841"
              className="flex-1 min-w-[240px] px-3.5 py-2 rounded border border-[#042e38]/25 text-sm"
            />
            <button
              type="button"
              onClick=${() => setQuery('SIDI-QR-2026-0128')}
              className="px-3 py-2 rounded bg-[#042e38] text-white text-xs font-semibold hover:bg-[#3d879b]"
            >
              Mimboman R+1
            </button>
            <button
              type="button"
              onClick=${() => setQuery('SIDI-QR-2026-0129')}
              className="px-3 py-2 rounded border border-[#042e38]/25 bg-[#f4f6f8] text-[#042e38] text-xs font-semibold hover:border-[#3d879b]"
            >
              Villa Odza
            </button>
            <button
              type="button"
              onClick=${() => setQuery('CMD-2026-841')}
              className="px-3 py-2 rounded border border-[#3d879b]/40 bg-[#3d879b]/10 text-[#042e38] text-xs font-semibold hover:bg-[#3d879b] hover:text-white"
            >
              Tester CMD-2026-841
            </button>
          </div>

          ${query.trim() &&
          (lookupResult
            ? (() => {
                const match = lookupResult.project;
                const ord = lookupResult.order;
                const eng = validatorList.find((e) => e.id === match.engineerId) || validatorList[0];
                const verifyHref = ord
                  ? `verify.html?qr=${encodeURIComponent(match.qrCodeId)}&order=${encodeURIComponent(ord.id)}`
                  : `verify.html?qr=${encodeURIComponent(match.qrCodeId)}`;
                return html`
                  <div className="mt-4 space-y-4">
                    <div className="p-4 rounded-md bg-[#3d879b]/10 border border-[#3d879b] flex flex-wrap items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-4">
                        <${QrCodeSvg} code=${match.qrCodeId} orderId=${ord ? ord.id : ''} size=${96} />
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
                            Signataire : ${eng.name} (${eng.reg}) · Normes : ${(match.norms || []).join(', ')}
                          </div>
                          ${ord &&
                          html`
                            <div className="mt-2 px-2.5 py-1.5 rounded bg-white border border-[#3d879b]/35 text-xs text-[#042e38]">
                              <strong>Commande ${ord.id}</strong> · Maître d’ouvrage : <strong>${ord.client}</strong> (${ord.city}) · Statut : ${ord.status}
                              ${Array.isArray(ord.flexOptions) && ord.flexOptions.length > 0
                                ? html`<div className="text-[11px] text-[#6e695e] mt-0.5">
                                    ${MODULE_NAMES.flexPlan} : ${ord.flexOptions.map((o) => enrichFcfaText(o)).join(' · ')}
                                  </div>`
                                : null}
                            </div>
                          `}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href=${verifyHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded bg-[#042e38] text-white text-xs font-semibold hover:bg-[#3d879b]"
                        >
                          Fiche publique ↗
                        </a>
                        <a
                          href=${`${verifyHref}&print=1`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded border border-[#042e38]/25 bg-white text-[#042e38] text-xs font-semibold hover:border-[#3d879b]"
                        >
                          🖨️ Imprimer PDF
                        </a>
                        <button
                          type="button"
                          onClick=${() => {
                            if (qrLib && typeof qrLib.downloadQrPng === 'function') {
                              const targetUrl = qrLib.buildVerifyUrl(match.qrCodeId, undefined, ord ? ord.id : '');
                              qrLib.downloadQrPng(targetUrl, `${match.qrCodeId || match.id}-QR.png`, { size: 512 });
                            }
                          }}
                          className="px-3 py-1.5 rounded border border-[#3d879b] bg-white text-[#042e38] text-xs font-semibold hover:bg-[#3d879b] hover:text-white transition"
                        >
                          ⬇ Télécharger QR (PNG)
                        </button>
                      </div>
                    </div>

                    ${existingOrderChecks.length > 0 &&
                    html`
                      <div className="p-3 rounded-md bg-[#042e38] text-white text-xs flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>⚠ Traçabilité anti-réutilisation :</strong> la commande ${ord.id} a déjà été contrôlée ${existingOrderChecks.length} fois
                          ${existingPermitsForOrder.length > 0 ? ` (Permis : ${existingPermitsForOrder.join(', ')})` : ''}.
                          ${duplicateRisk ? ' Attention : un numéro de permis différent vient d’être saisi !' : ''}
                        </span>
                      </div>
                    `}

                    <!-- Formulaire d'enregistrement au journal d'audit -->
                    ${typeof onRecordCheck === 'function' &&
                    html`
                      <form onSubmit=${handleSubmitCheck} className="p-4 rounded-md bg-[#f4f6f8] border border-[#042e38]/15 space-y-3">
                        <div className="font-display text-xs tracking-wider uppercase text-[#042e38]">
                          Enregistrer ce contrôle au journal municipal (Permis de bâtir)
                        </div>
                        ${formError &&
                        html`<div className="p-2 rounded bg-white border border-[#042e38] text-xs font-semibold text-[#042e38]">
                          ${formError}
                        </div>`}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-[#042e38] mb-1">Mairie / Collectivité</label>
                            <input
                              type="text"
                              value=${municipality}
                              onInput=${(e) => setMunicipality(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 bg-white text-xs"
                              required
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#042e38] mb-1">N° Dossier Permis de Bâtir</label>
                            <input
                              type="text"
                              value=${permitRef}
                              onInput=${(e) => setPermitRef(e.target.value)}
                              placeholder="Ex : PB-YDE5-2026-042"
                              className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 bg-white text-xs"
                              required
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#042e38] mb-1">Maître d’ouvrage / Demandeur</label>
                            <input
                              type="text"
                              value=${applicantName}
                              onInput=${(e) => setApplicantName(e.target.value)}
                              placeholder="Nom du pétitionnaire"
                              className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 bg-white text-xs"
                              required
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#042e38] mb-1">Verdict du contrôle</label>
                            <select
                              value=${verdict}
                              onChange=${(e) => setVerdict(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 bg-white text-xs font-semibold text-[#042e38]"
                            >
                              ${verdicts.map((v) => html`<option key=${v} value=${v}>${v}</option>`)}
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-3 items-end">
                          <div className="flex-1 min-w-[240px]">
                            <label className="block text-[11px] font-bold text-[#042e38] mb-1">Observations techniques du guichet</label>
                            <input
                              type="text"
                              value=${notes}
                              onInput=${(e) => setNotes(e.target.value)}
                              placeholder="Implantation parcelle, cohérence visas ONIGC/ONAC, pièces jointes..."
                              className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 bg-white text-xs"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled=${submitting}
                            className="px-4 py-2 rounded bg-[#3d879b] text-white text-xs font-semibold hover:bg-[#042e38] transition disabled:opacity-60"
                          >
                            ${submitting ? 'Enregistrement...' : '✓ Enregistrer ce contrôle'}
                          </button>
                        </div>
                      </form>
                    `}
                  </div>
                `;
              })()
            : html`
                <div className="mt-4 p-3 rounded bg-[#6e695e]/10 text-xs text-[#333334]">
                  Aucun dossier correspondant trouvé dans le registre.
                </div>
              `)}
        </div>

        <!-- Journal d'Audit des Contrôles Municipaux -->
        <div className="bg-white rounded-lg border border-[#042e38]/12 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#042e38]/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg text-[#042e38] uppercase">
                Journal d’audit des contrôles municipaux (${filteredChecks.length})
              </h2>
              <p className="text-xs text-[#6e695e]">
                Historique horodaté des vérifications effectuées au guichet permis de bâtir (traçabilité anti-fraude)
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              ${['all', ...verdicts].map(
                (v) => html`
                  <button
                    key=${v}
                    type="button"
                    onClick=${() => setVerdictFilter(v)}
                    className=${`px-2.5 py-1 rounded text-xs font-semibold border transition ${
                      verdictFilter === v
                        ? 'bg-[#042e38] text-white border-[#042e38]'
                        : 'bg-white text-[#333334] border-[#042e38]/20 hover:border-[#3d879b]'
                    }`}
                  >
                    ${v === 'all' ? 'Tous' : v}
                  </button>
                `
              )}
            </div>
          </div>

          ${filteredChecks.length === 0
            ? html`<div className="p-6 text-sm text-[#6e695e]">Aucun contrôle municipal enregistré pour ce filtre.</div>`
            : html`
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#f4f6f8] text-[#6e695e] text-xs uppercase border-b border-[#042e38]/10">
                        <th className="py-2.5 px-3">Date / ID</th>
                        <th className="py-2.5 px-3">Mairie & Permis</th>
                        <th className="py-2.5 px-3">Dossier & QR</th>
                        <th className="py-2.5 px-3">Demandeur / Commande</th>
                        <th className="py-2.5 px-3">Verdict</th>
                        <th className="py-2.5 px-3 text-right">Certificat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#042e38]/10">
                      ${filteredChecks.map((chk) => {
                        const certHref = chk.orderId
                          ? `verify.html?qr=${encodeURIComponent(chk.qrCodeId)}&order=${encodeURIComponent(chk.orderId)}`
                          : `verify.html?qr=${encodeURIComponent(chk.qrCodeId)}`;
                        return html`
                          <tr key=${chk.id} className="hover:bg-[#f4f6f8]/60 align-top">
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="font-display text-xs text-[#042e38]">${chk.id}</div>
                              <div className="text-[11px] text-[#6e695e]">${formatDateTime(chk.checkedAt)}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-[#042e38]">${chk.municipality}</div>
                              <div className="text-xs text-[#3d879b] font-semibold">${chk.permitRef || '—'}</div>
                              <div className="text-[11px] text-[#6e695e]">${chk.agentName}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-[#333334]">${chk.projectName}</div>
                              <div className="text-[11px] text-[#6e695e]">${chk.qrCodeId} · ${chk.projectId}</div>
                              ${chk.notes &&
                              html`<div className="text-[11px] text-[#6e695e] italic mt-0.5 max-w-xs">${chk.notes}</div>`}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-medium text-[#333334]">${chk.applicantName || '—'}</div>
                              ${chk.orderId &&
                              html`<div className="text-[11px] font-display text-[#3d879b]">${chk.orderId}</div>`}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className=${`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${verdictBadgeClass(chk.verdict)}`}>
                                ${chk.verdict}
                              </span>
                              <div className="text-[10px] text-[#939598] mt-1">${chk.fingerprint}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <a
                                href=${certHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded border border-[#042e38]/20 text-[11px] font-semibold text-[#042e38] hover:border-[#3d879b]"
                              >
                                Ouvrir ↗
                              </a>
                            </td>
                          </tr>
                        `;
                      })}
                    </tbody>
                  </table>
                </div>
              `}
        </div>

        <!-- Registry Cards -->
        <div>
          <h2 className="font-display text-lg text-[#042e38] uppercase mb-3">
            Registre des modèles certifiés (${certified.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            ${certified.map((proj) => {
              const eng = validatorList.find((e) => e.id === proj.engineerId) || validatorList[0];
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
                      <button
                        type="button"
                        onClick=${() => setQuery(proj.qrCodeId)}
                        className="px-2.5 py-1 rounded bg-[#3d879b] text-white text-[11px] font-semibold hover:bg-[#042e38]"
                      >
                        Contrôler
                      </button>
                      <a
                        href=${`verify.html?qr=${encodeURIComponent(proj.qrCodeId)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded bg-[#042e38] text-white text-[11px] font-semibold hover:bg-[#3d879b]"
                      >
                        Fiche ↗
                      </a>
                      <a
                        href=${`verify.html?qr=${encodeURIComponent(proj.qrCodeId)}&print=1`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded border border-[#042e38]/20 bg-[#f4f6f8] text-[#042e38] text-[11px] font-semibold hover:border-[#3d879b]"
                      >
                        🖨️ PDF
                      </a>
                    </div>
                  </div>
                </div>
              `;
            })}
          </div>
        </div>
          </div>
        `}
      </div>
    `;
  }

  global.SIDICAM_ADMIN.QrCodeSvg = QrCodeSvg;
  global.SIDICAM_ADMIN.QrRegistryView = QrRegistryView;
})(window);
