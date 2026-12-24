/**
 * SIDI-CAM Back-Office — Modale optionnelle d'Assistant IA (Auto-remplissage 3 étapes)
 * Charte Master Design SARL : #042e38, #3d879b, #6e695e, #939598, #333334, #ffffff
 */
(function (global) {
  'use strict';

  const { useState } = global.React;
  const {
    html,
    TYPOLOGIES,
    BIOCLIMATIC_CHOICES,
    CONSTRUCTIVE_SYSTEMS,
    FOUNDATION_TYPES,
    GAMME_LABELS,
    DEFAULT_PRICING_MATRIX,
    computeMatrixPrice,
    formatUSD,
  } = global.SIDICAM_ADMIN;

  const NAME_THEMES = [
    { id: 'fleuves', label: 'Fleuves & Rivières (Sanaga, Wouri, Nyong...)' },
    { id: 'montagnes', label: 'Montagnes & Collines (Fako, Mandara, Oku...)' },
    { id: 'flore', label: 'Flore & Forêts (Iroko, Moabi, Ayous...)' },
    { id: 'libre', label: 'Libre / Architectural' },
  ];

  function isPreviewableImg(pathStr) {
    return /\.(png|jpe?g|webp|svg|gif)(\?.*)?$/i.test(String(pathStr || ''));
  }

  function cleanFileLabel(pathStr) {
    const base = String(pathStr || '').split('/').pop() || '';
    return decodeURIComponent(base).replace(/^\d+-[a-f0-9]+-/i, '') || base;
  }

  function AiPrefillModal({ existingMedia, pricingMatrix, currentUser, onClose, onApplyPrefill }) {
    const isAdmin = !currentUser || currentUser.role === 'admin';
    const [step, setStep] = useState(1); // 1 = Import & thème | 2 = Revue & édition
    const [dragOver, setDragOver] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [analyzing, setAnalyzing] = useState(false);
    const [statusMsg, setStatusMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');

    // Uploaded files stored in memory for reuse in Tab 4 without re-upload:
    // [{ name, size, mimeType, url }]
    const [stagedFiles, setStagedFiles] = useState([]);
    const [theme, setTheme] = useState('fleuves');
    const [instruction, setInstruction] = useState('');

    // Step 2 staging state
    const [nameProposals, setNameProposals] = useState([]);
    const [draft, setDraft] = useState(null);
    const [classifiedMedia, setClassifiedMedia] = useState({
      mainImage: '',
      gallery3d: [],
      blueprintFiles: [],
    });
    const [badgeInput, setBadgeInput] = useState('');

    async function handleFilesAdded(fileList) {
      if (!fileList || fileList.length === 0) return;
      const uploader = global.SIDICAM_ADMIN.uploadFile;
      if (!uploader) return;
      setErrorMsg('');
      setUploading(true);
      setStatusMsg('Téléversement des fichiers vers le serveur...');

      try {
        const nextFiles = [...stagedFiles];
        let skippedDupes = 0;

        for (const file of Array.from(fileList)) {
          const alreadyInStage = nextFiles.some(
            (f) => f.name.toLowerCase() === file.name.toLowerCase() && f.size === file.size
          );
          if (alreadyInStage) {
            skippedDupes++;
            continue;
          }
          const uploaded = await uploader(file, 'public');
          nextFiles.push({
            name: file.name,
            size: file.size,
            mimeType: file.type || 'application/octet-stream',
            url: uploaded.url,
          });
        }

        setStagedFiles(nextFiles);
        setStatusMsg(
          skippedDupes > 0
            ? `✓ Fichiers prêts (${skippedDupes} doublon(s) ignoré(s)).`
            : `✓ ${nextFiles.length} fichier(s) prêt(s) pour analyse et transfert vers l'onglet 4.`
        );
      } catch (err) {
        setErrorMsg('Erreur lors du téléversement : ' + (err.message || 'échec réseau'));
        setStatusMsg('');
      } finally {
        setUploading(false);
      }
    }

    function removeStagedFile(idx) {
      setStagedFiles((prev) => prev.filter((_, i) => i !== idx));
    }

    async function handleAnalyze() {
      if (stagedFiles.length === 0 && !instruction.trim()) {
        setErrorMsg('Déposez au moins un fichier ou saisissez une consigne pour lancer l’analyse.');
        return;
      }
      setErrorMsg('');
      setAnalyzing(true);
      try {
        const res = await fetch('/api/ai/prefill-project', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            theme,
            instruction: instruction.trim(),
            files: stagedFiles,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.proposed) {
          throw new Error(data.error || 'Analyse impossible.');
        }
        setNameProposals(Array.isArray(data.nameProposals) ? data.nameProposals : []);
        setDraft(JSON.parse(JSON.stringify(data.proposed)));
        setClassifiedMedia(
          data.media || { mainImage: '', gallery3d: [], blueprintFiles: [] }
        );
        setStep(2);
      } catch (err) {
        setErrorMsg(err.message || 'Erreur lors de l’analyse IA.');
      } finally {
        setAnalyzing(false);
      }
    }

    function updateDraft(field, value) {
      setDraft((prev) => {
        if (!prev) return prev;
        const next = Object.assign({}, prev, { [field]: value });
        if (field === 'gamme' || field === 'bedrooms' || field === 'typology') {
          const mp = computeMatrixPrice(
            pricingMatrix || DEFAULT_PRICING_MATRIX,
            next.gamme || 'standard',
            next.bedrooms,
            next.typology
          );
          next.priceFullPack = mp.priceFullPack;
          next.priceCalcOnly = mp.priceCalcOnly;
          next.priceArchiOnly = mp.priceArchiOnly;
        }
        return next;
      });
    }

    function toggleBioOption(optId) {
      setDraft((prev) => {
        if (!prev) return prev;
        const list = prev.bioclimaticOptions || [];
        return Object.assign({}, prev, {
          bioclimaticOptions: list.includes(optId)
            ? list.filter((x) => x !== optId)
            : [...list, optId],
        });
      });
    }

    function addDraftBadge() {
      const v = badgeInput.trim();
      if (!v || !draft) return;
      if (!(draft.badges || []).includes(v)) {
        updateDraft('badges', [...(draft.badges || []), v]);
      }
      setBadgeInput('');
    }

    function handleValidateAndPrefill() {
      if (!draft) return;
      onApplyPrefill({
        proposed: draft,
        media: classifiedMedia,
        stagedFiles,
      });
    }

    const existingCount =
      (existingMedia && existingMedia.mainImage ? 1 : 0) +
      ((existingMedia && existingMedia.gallery3d) || []).length +
      ((existingMedia && existingMedia.blueprintFiles) || []).length;

    return html`
      <div
        className="fixed inset-0 z-50 bg-[#042e38]/75 flex items-center justify-center p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label="Assistant IA de pré-remplissage"
      >
        <div className="bg-white rounded-xl max-w-4xl w-full overflow-hidden shadow-2xl border border-[#042e38]/20 my-auto max-h-[92vh] flex flex-col">
          <!-- Modal Header -->
          <div className="px-6 py-4 bg-[#042e38] text-white border-b-4 border-[#3d879b] flex items-center justify-between gap-3 shrink-0">
            <div>
              <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
                ✨ ASSISTANT IA DE PRÉ-REMPLISSAGE · ÉTAPE ${step} SUR 2
              </div>
              <h2 className="font-display text-xl uppercase mt-0.5">
                ${step === 1
                  ? 'Import des fichiers & Thème architectural'
                  : 'Revue, choix du nom & édition avant transfert'}
              </h2>
            </div>
            <button
              type="button"
              onClick=${onClose}
              className="text-white/80 hover:text-white text-2xl leading-none px-2"
              aria-label="Fermer"
            >
              ×
            </button>
          </div>

          <!-- Modal Body -->
          <div className="p-6 overflow-y-auto space-y-5 flex-1">
            ${errorMsg &&
            html`<div className="p-3 rounded bg-[#042e38]/10 border border-[#042e38] text-[#042e38] text-xs font-semibold">
              ${errorMsg}
            </div>`}

            ${step === 1 &&
            html`
              <div className="space-y-5">
                <div className="p-3.5 rounded-lg bg-[#f4f6f8] border border-[#042e38]/12 text-xs text-[#333334] leading-relaxed">
                  Déposez vos rendus 3D, images de façades ou plans cotés (PDF, PNG, JPG, DWG/DXF). L’assistant propose automatiquement un nom selon le thème choisi et pré-remplit les onglets <strong>1, 2, 3 et 4</strong> sans aucun verrouillage ni sauvegarde forcée.
                  ${existingCount > 0
                    ? html`<span className="block mt-1 text-[#3d879b] font-semibold">
                        Note : l’onglet 4 contient déjà ${existingCount} média(s) ; les doublons éventuels seront automatiquement ignorés.
                      </span>`
                    : ''}
                </div>

                <!-- Mirror of Tab 4 DropZone -->
                <div
                  onDragOver=${(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave=${() => setDragOver(false)}
                  onDrop=${(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    handleFilesAdded(e.dataTransfer.files);
                  }}
                  className=${`border-2 border-dashed rounded-lg p-6 transition text-center ${
                    dragOver
                      ? 'border-[#3d879b] bg-[#3d879b]/10'
                      : 'border-[#042e38]/25 bg-[#f4f6f8]'
                  }`}
                >
                  <div className="font-semibold text-sm text-[#042e38]">
                    Zone de dépôt des plans & visuels (Miroir Onglet 4)
                  </div>
                  <div className="text-xs text-[#6e695e] mt-1">
                    Glissez vos fichiers PNG, JPG, WEBP, PDF, DWG ou DXF ici (max 25 Mo/fichier)
                  </div>
                  <div className="mt-4 flex justify-center">
                    <label className="cursor-pointer px-4 py-2 rounded bg-white border border-[#042e38]/25 text-xs font-semibold text-[#042e38] hover:border-[#3d879b] shadow-sm">
                      ${uploading ? 'Téléversement en cours...' : 'Parcourir les fichiers'}
                      <input
                        type="file"
                        accept="image/*,.pdf,.dwg,.dxf,.xlsx,.xls,.csv"
                        multiple
                        disabled=${uploading}
                        className="hidden"
                        onChange=${(e) => {
                          handleFilesAdded(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  ${statusMsg &&
                  html`<div className="mt-3 text-xs font-semibold text-[#3d879b]">${statusMsg}</div>`}

                  <!-- Section 4: Onglet 6 (Matrice de Prix IA) -->
                <div className="rounded-lg border border-[#3d879b]/35 bg-[#3d879b]/5 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-display text-xs uppercase tracking-wider text-[#042e38] font-bold">
                      4. Onglet 6 — Tarification IA (Gamme × Capacité)
                    </div>
                    <span className="text-[11px] font-semibold text-[#3d879b]">
                      ${isAdmin
                        ? 'Admin : grille globale modifiable dans Référentiel Prix'
                        : 'Tarif conseillé selon la grille Master Design (modifiable librement)'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#042e38] mb-1">Gamme détectée / choisie</label>
                      <select
                        value=${draft.gamme || 'standard'}
                        onChange=${(e) => updateDraft('gamme', e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm bg-white"
                      >
                        ${Object.keys(GAMME_LABELS).map(
                          (gk) => html`<option key=${gk} value=${gk}>${GAMME_LABELS[gk]}</option>`
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#042e38] mb-1">
                        Pack complet (FCFA) <span className="font-normal text-[#6e695e]">(${formatUSD(draft.priceFullPack || 0)})</span>
                      </label>
                      <input
                        type="number"
                        step="1000"
                        value=${draft.priceFullPack || 0}
                        onInput=${(e) => updateDraft('priceFullPack', Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm font-display text-[#042e38] bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#042e38] mb-1">
                        Note seule ~37 % (FCFA) <span className="font-normal text-[#6e695e]">(${formatUSD(draft.priceCalcOnly || 0)})</span>
                      </label>
                      <input
                        type="number"
                        step="1000"
                        value=${draft.priceCalcOnly || 0}
                        onInput=${(e) => updateDraft('priceCalcOnly', Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm font-display text-[#042e38] bg-white"
                      />
                    </div>
                  </div>
                </div>

                ${stagedFiles.length > 0 &&
                  html`
                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-left">
                      ${stagedFiles.map(
                        (f, idx) => html`
                          <div
                            key=${`${f.url}-${idx}`}
                            className="relative rounded border border-[#042e38]/15 bg-white overflow-hidden"
                          >
                            <div className="aspect-video bg-[#042e38]/5 flex items-center justify-center overflow-hidden">
                              ${isPreviewableImg(f.url)
                                ? html`<img
                                    src=${f.url}
                                    alt=${f.name}
                                    className="w-full h-full object-cover"
                                  />`
                                : html`<span className="text-xs font-semibold text-[#042e38] px-2 text-center">
                                    📄 ${f.name.split('.').pop().toUpperCase()}
                                  </span>`}
                            </div>
                            <div className="px-2 py-1.5 text-[11px] text-[#042e38] truncate font-medium" title=${f.name}>
                              ${f.name}
                            </div>
                            <button
                              type="button"
                              onClick=${() => removeStagedFile(idx)}
                              title="Retirer ce fichier"
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#042e38] text-white text-xs font-bold leading-none flex items-center justify-center hover:bg-[#3d879b]"
                            >
                              ×
                            </button>
                          </div>
                        `
                      )}
                    </div>
                  `}
                </div>

                <!-- Theme & Instruction -->
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#042e38] mb-1.5">
                      Thème pour le nom du plan
                    </label>
                    <select
                      value=${theme}
                      onChange=${(e) => setTheme(e.target.value)}
                      className="w-full px-3 py-2.5 rounded border border-[#042e38]/25 text-sm bg-white focus:outline-none focus:border-[#3d879b]"
                    >
                      ${NAME_THEMES.map(
                        (th) => html`<option key=${th.id} value=${th.id}>${th.label}</option>`
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#042e38] mb-1.5">
                      Consigne optionnelle (type, chambres, ville, matériaux...)
                    </label>
                    <input
                      type="text"
                      value=${instruction}
                      onInput=${(e) => setInstruction(e.target.value)}
                      placeholder="Ex : Duplex 4 chambres en BTC 180 m² à Douala"
                      className="w-full px-3 py-2.5 rounded border border-[#042e38]/25 text-sm focus:outline-none focus:border-[#3d879b]"
                    />
                  </div>
                </div>
              </div>
            `}

            ${step === 2 &&
            draft &&
            html`
              <div className="space-y-5">
                <!-- 10 Name Proposals -->
                <div className="p-4 rounded-lg bg-[#042e38]/5 border border-[#042e38]/15 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold uppercase tracking-wide text-[#042e38]">
                      10 propositions de Nom du plan (cliquez pour sélectionner)
                    </div>
                    <span className="text-[11px] text-[#6e695e]">
                      Thème : ${(NAME_THEMES.find((t) => t.id === theme) || NAME_THEMES[0]).label}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    ${nameProposals.map((proposal) => {
                      const active = draft.name === proposal;
                      return html`
                        <button
                          key=${proposal}
                          type="button"
                          onClick=${() => updateDraft('name', proposal)}
                          className=${`px-3 py-1.5 rounded-md text-xs font-semibold border transition ${
                            active
                              ? 'bg-[#3d879b] text-white border-[#3d879b] shadow-sm'
                              : 'bg-white text-[#042e38] border-[#042e38]/20 hover:border-[#3d879b]'
                          }`}
                        >
                          ${active ? '✓ ' : ''}${proposal}
                        </button>
                      `;
                    })}
                  </div>
                </div>

                <!-- Section 1: Onglet 1 (Général) -->
                <div className="rounded-lg border border-[#042e38]/15 p-4 space-y-4">
                  <div className="font-display text-xs uppercase tracking-wider text-[#3d879b] font-bold">
                    1. Onglet 1 — Général
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#042e38] mb-1">Nom du plan</label>
                      <input
                        type="text"
                        value=${draft.name}
                        onInput=${(e) => updateDraft('name', e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#042e38] mb-1">Typologie</label>
                      <select
                        value=${draft.typology}
                        onChange=${(e) => updateDraft('typology', e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm bg-white"
                      >
                        ${TYPOLOGIES.map(
                          (tp) => html`<option key=${tp.id} value=${tp.adminValue}>${tp.adminValue}</option>`
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#042e38] mb-1">Style architectural</label>
                      <input
                        type="text"
                        value=${draft.style}
                        onInput=${(e) => updateDraft('style', e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#042e38] mb-1">Badges techniques proposés</label>
                    <div className="flex flex-wrap items-center gap-2">
                      ${(draft.badges || []).map(
                        (b) => html`
                          <span
                            key=${b}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#3d879b]/15 text-[#042e38] text-xs font-semibold"
                          >
                            ${b}
                            <button
                              type="button"
                              onClick=${() =>
                                updateDraft(
                                  'badges',
                                  (draft.badges || []).filter((x) => x !== b)
                                )
                              }
                              className="text-[#6e695e] hover:text-[#042e38]"
                            >
                              ×
                            </button>
                          </span>
                        `
                      )}
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value=${badgeInput}
                          onInput=${(e) => setBadgeInput(e.target.value)}
                          placeholder="Ajouter un badge"
                          className="px-2.5 py-1 rounded border border-[#042e38]/25 text-xs"
                        />
                        <button
                          type="button"
                          onClick=${addDraftBadge}
                          className="px-2.5 py-1 rounded bg-[#042e38] text-white text-xs font-semibold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Section 2: Onglet 2 (Dimensions & Pièces) -->
                <div className="rounded-lg border border-[#042e38]/15 p-4 space-y-4">
                  <div className="font-display text-xs uppercase tracking-wider text-[#3d879b] font-bold">
                    2. Onglet 2 — Dimensions & Pièces
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#042e38] mb-1">Surface habitable (m²)</label>
                      <input
                        type="number"
                        value=${draft.surfaceHabitable}
                        onInput=${(e) => updateDraft('surfaceHabitable', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#042e38] mb-1">Surface annexe (m²)</label>
                      <input
                        type="number"
                        value=${draft.surfaceAnnexe}
                        onInput=${(e) => updateDraft('surfaceAnnexe', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 lg:col-span-3">
                      <label className="block text-[11px] font-bold text-[#042e38] mb-1">Type de toiture</label>
                      <input
                        type="text"
                        value=${draft.roofType}
                        onInput=${(e) => updateDraft('roofType', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#042e38] mb-1">Longueur bâti (m)</label>
                      <input
                        type="number"
                        value=${draft.length}
                        onInput=${(e) => updateDraft('length', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#042e38] mb-1">Largeur bâti (m)</label>
                      <input
                        type="number"
                        value=${draft.width}
                        onInput=${(e) => updateDraft('width', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#042e38] mb-1">Terrain L min (m)</label>
                      <input
                        type="number"
                        value=${draft.plotMinLength}
                        onInput=${(e) => updateDraft('plotMinLength', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#042e38] mb-1">Terrain l min (m)</label>
                      <input
                        type="number"
                        value=${draft.plotMinWidth}
                        onInput=${(e) => updateDraft('plotMinWidth', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#042e38] mb-1">Chambres</label>
                      <input
                        type="number"
                        value=${draft.bedrooms}
                        onInput=${(e) => updateDraft('bedrooms', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#042e38] mb-1">Suites parentales</label>
                      <input
                        type="number"
                        value=${draft.suites}
                        onInput=${(e) => updateDraft('suites', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#042e38] mb-1">Salles d'eau / WC</label>
                      <input
                        type="number"
                        value=${draft.bathrooms}
                        onInput=${(e) => updateDraft('bathrooms', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#042e38] mb-1">Places de parking</label>
                      <input
                        type="number"
                        value=${draft.parking}
                        onInput=${(e) => updateDraft('parking', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/25 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <!-- Section 3: Onglet 3 (Bioclimatisme & Matériaux) -->
                <div className="rounded-lg border border-[#042e38]/15 p-4 space-y-4">
                  <div className="font-display text-xs uppercase tracking-wider text-[#3d879b] font-bold">
                    3. Onglet 3 — Bioclimatisme & Matériaux
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-[#042e38] mb-1">Système constructif principal</label>
                        <select
                          value=${draft.constructiveSystem}
                          onChange=${(e) => updateDraft('constructiveSystem', e.target.value)}
                          className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm bg-white"
                        >
                          ${CONSTRUCTIVE_SYSTEMS.map(
                            (cs) => html`<option key=${cs.value} value=${cs.value}>${cs.label}</option>`
                          )}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#042e38] mb-1">Type de fondation recommandé</label>
                        <select
                          value=${draft.foundationType}
                          onChange=${(e) => updateDraft('foundationType', e.target.value)}
                          className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm bg-white"
                        >
                          ${FOUNDATION_TYPES.map(
                            (ft) => html`<option key=${ft} value=${ft}>${ft}</option>`
                          )}
                        </select>
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-bold text-[#042e38] mb-2">Dispositifs bioclimatiques intégrés</div>
                      <div className="space-y-2 bg-[#f4f6f8] p-3 rounded border border-[#042e38]/12">
                        ${BIOCLIMATIC_CHOICES.map(
                          (opt) => html`
                            <label key=${opt.id} className="flex items-center gap-2 text-xs cursor-pointer">
                              <input
                                type="checkbox"
                                checked=${(draft.bioclimaticOptions || []).includes(opt.id)}
                                onChange=${() => toggleBioOption(opt.id)}
                                className="w-4 h-4 accent-[#3d879b]"
                              />
                              <span>${opt.fr}</span>
                            </label>
                          `
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Section 4: Onglet 6 (Matrice de Prix IA) -->
                <div className="rounded-lg border border-[#3d879b]/35 bg-[#3d879b]/5 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-display text-xs uppercase tracking-wider text-[#042e38] font-bold">
                      4. Onglet 6 — Tarification IA (Gamme × Capacité)
                    </div>
                    <span className="text-[11px] font-semibold text-[#3d879b]">
                      ${isAdmin
                        ? 'Admin : grille globale modifiable dans Référentiel Prix'
                        : 'Tarif conseillé selon la grille Master Design (modifiable librement)'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#042e38] mb-1">Gamme détectée / choisie</label>
                      <select
                        value=${draft.gamme || 'standard'}
                        onChange=${(e) => updateDraft('gamme', e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm bg-white"
                      >
                        ${Object.keys(GAMME_LABELS).map(
                          (gk) => html`<option key=${gk} value=${gk}>${GAMME_LABELS[gk]}</option>`
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#042e38] mb-1">
                        Pack complet (FCFA) <span className="font-normal text-[#6e695e]">(${formatUSD(draft.priceFullPack || 0)})</span>
                      </label>
                      <input
                        type="number"
                        step="1000"
                        value=${draft.priceFullPack || 0}
                        onInput=${(e) => updateDraft('priceFullPack', Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm font-display text-[#042e38] bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#042e38] mb-1">
                        Note seule ~37 % (FCFA) <span className="font-normal text-[#6e695e]">(${formatUSD(draft.priceCalcOnly || 0)})</span>
                      </label>
                      <input
                        type="number"
                        step="1000"
                        value=${draft.priceCalcOnly || 0}
                        onInput=${(e) => updateDraft('priceCalcOnly', Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm font-display text-[#042e38] bg-white"
                      />
                    </div>
                  </div>
                </div>

                ${stagedFiles.length > 0 &&
                html`
                  <div className="p-3.5 rounded-lg bg-[#f4f6f8] border border-[#042e38]/12 text-xs text-[#042e38]">
                    <strong>Transfert vers l'onglet 4 (Médias & Aperçus) :</strong> ${stagedFiles.length} fichier(s) déjà téléversé(s) seront ajoutés directement sans double upload
                    ${classifiedMedia.mainImage ? ` (image principale : ${cleanFileLabel(classifiedMedia.mainImage)})` : ''}.
                  </div>
                `}
              </div>
            `}
          </div>

          <!-- Modal Footer -->
          <div className="px-6 py-4 bg-[#f4f6f8] border-t border-[#042e38]/12 flex flex-wrap items-center justify-between gap-3 shrink-0">
            ${step === 1
              ? html`
                  <button
                    type="button"
                    onClick=${onClose}
                    className="px-4 py-2 rounded border border-[#042e38]/25 bg-white text-[#042e38] text-xs sm:text-sm font-semibold hover:border-[#042e38]"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    disabled=${uploading || analyzing}
                    onClick=${handleAnalyze}
                    className="px-5 py-2 rounded bg-[#3d879b] text-white text-xs sm:text-sm font-semibold hover:bg-[#042e38] transition disabled:opacity-60"
                  >
                    ${analyzing
                      ? 'Analyse en cours...'
                      : '✨ Analyser les fichiers et générer les propositions'}
                  </button>
                `
              : html`
                  <button
                    type="button"
                    onClick=${() => setStep(1)}
                    className="px-4 py-2 rounded border border-[#042e38]/25 bg-white text-[#042e38] text-xs sm:text-sm font-semibold hover:border-[#042e38]"
                  >
                    ← Retour aux fichiers
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick=${onClose}
                      className="px-4 py-2 rounded border border-[#042e38]/25 bg-white text-[#042e38] text-xs sm:text-sm font-semibold hover:border-[#042e38]"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick=${handleValidateAndPrefill}
                      className="px-5 py-2 rounded bg-[#042e38] text-white text-xs sm:text-sm font-semibold hover:bg-[#3d879b] transition"
                    >
                      ✓ Valider et pré-remplir les onglets
                    </button>
                  </div>
                `}
          </div>
        </div>
      </div>
    `;
  }

  global.SIDICAM_ADMIN.AiPrefillModal = AiPrefillModal;
})(window);
