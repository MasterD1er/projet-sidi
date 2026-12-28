/**
 * SIDI-CAM Back-Office — Formulaire d'ajout/édition multi-onglets (6 onglets)
 */
(function (global) {
  'use strict';

  const { useState, useRef } = global.React;
  const {
    html,
    DualPrice,
    formatUSD,
    MODULE_NAMES,
    FLEXPLAN_BOUNDS,
    PACK_PRICING_DEFAULTS,
    computeFormulaPrice,
    TYPOLOGIES,
    BIOCLIMATIC_CHOICES,
    NORMS_CHOICES,
    CONSTRUCTIVE_SYSTEMS,
    FOUNDATION_TYPES,
    DELIVERABLE_LABELS,
    ENGINEERS_ONIGC,
    estimateKeyMaterials,
    DEFAULT_MATERIALS_RATIOS,
  } = global.SIDICAM_ADMIN;

  const TABS = [
    { id: 1, label: '1. Général' },
    { id: 2, label: '2. Dimensions & Pièces' },
    { id: 3, label: '3. Bioclimatisme & Matériaux' },
    { id: 4, label: '4. Médias & Aperçus' },
    { id: 5, label: `5. Livrables · ${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation}` },
    { id: 6, label: `6. Tarifs, DQE & ${MODULE_NAMES.flexPlan}` },
  ];

  function cleanFileLabel(pathStr) {
    const base = String(pathStr || '').split('/').pop() || '';
    return decodeURIComponent(base).replace(/^\d+-[a-f0-9]+-/i, '') || base;
  }

  function isPreviewableImg(pathStr) {
    return /\.(png|jpe?g|webp|svg|gif)(\?.*)?$/i.test(String(pathStr || ''));
  }

  function parsePosition(posStr) {
    const parts = String(posStr || '50% 50%').trim().split(/\s+/);
    const x = Math.min(100, Math.max(0, parseFloat(parts[0]) || 50));
    const y = Math.min(100, Math.max(0, parseFloat(parts[1]) || 50));
    return { x, y };
  }

  function ImageFocalPreview({ src, alt, position, onChangePosition }) {
    const boxRef = useRef(null);
    const dragRef = useRef(null);
    const [dragging, setDragging] = useState(false);
    const pos = parsePosition(position);

    function handlePointerDown(e) {
      if (!src) return;
      e.preventDefault();
      const box = boxRef.current;
      if (!box) return;
      box.setPointerCapture(e.pointerId);
      dragRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: pos.x,
        startY: pos.y,
        width: Math.max(1, box.clientWidth),
        height: Math.max(1, box.clientHeight),
      };
      setDragging(true);
    }

    function handlePointerMove(e) {
      const d = dragRef.current;
      if (!d) return;
      const dxPct = ((e.clientX - d.startClientX) / d.width) * 100;
      const dyPct = ((e.clientY - d.startClientY) / d.height) * 100;
      const nextX = Math.round(Math.min(100, Math.max(0, d.startX - dxPct)));
      const nextY = Math.round(Math.min(100, Math.max(0, d.startY - dyPct)));
      onChangePosition(`${nextX}% ${nextY}%`);
    }

    function handlePointerUp(e) {
      if (dragRef.current && boxRef.current) {
        try {
          boxRef.current.releasePointerCapture(e.pointerId);
        } catch (_) {}
      }
      dragRef.current = null;
      setDragging(false);
    }

    return html`
      <div className="space-y-2">
        <div
          ref=${boxRef}
          onPointerDown=${handlePointerDown}
          onPointerMove=${handlePointerMove}
          onPointerUp=${handlePointerUp}
          onPointerCancel=${handlePointerUp}
          style=${{ touchAction: 'none' }}
          className=${`relative rounded-md overflow-hidden border-2 aspect-video bg-[#042e38] select-none transition ${
            dragging ? 'border-[#3d879b] cursor-grabbing shadow-md' : 'border-[#042e38]/20 cursor-grab'
          }`}
          title="Cliquez et maintenez le bouton de la souris puis glissez pour recadrer l'image"
        >
          ${src
            ? html`<img
                src=${src}
                alt=${alt}
                draggable=${false}
                style=${{ objectPosition: `${pos.x}% ${pos.y}%` }}
                className="w-full h-full object-cover pointer-events-none"
              />`
            : html`<div className="w-full h-full flex items-center justify-center text-xs text-white/60">
                Aucune image principale sélectionnée
              </div>`}
          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
            <span className="px-2 py-0.5 rounded bg-[#042e38]/85 text-white text-[10px] font-semibold">
              ✋ Clic maintenu + glisser pour cadrer (${Math.round(pos.x)}% · ${Math.round(pos.y)}%)
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#6e695e]">
          <span>Cadrage appliqué sur le catalogue et la fiche détail</span>
          <button
            type="button"
            onClick=${() => onChangePosition('50% 50%')}
            className="px-2.5 py-1 rounded border border-[#042e38]/20 bg-white text-[#042e38] font-semibold hover:border-[#3d879b]"
          >
            Recentrer (50% / 50%)
          </button>
        </div>
      </div>
    `;
  }

  function DropZone({ title, hint, files, onSimulateUpload, onRemoveFile, accept }) {
    const [dragOver, setDragOver] = useState(false);

    function handleFiles(fileList) {
      if (!fileList || fileList.length === 0) return;
      const names = Array.from(fileList).map((f) => f.name);
      onSimulateUpload(names, fileList);
    }

    const safeFiles = (files || []).filter(Boolean);

    return html`
      <div
        onDragOver=${(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave=${() => setDragOver(false)}
        onDrop=${(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        className=${`border-2 border-dashed rounded-lg p-4 transition text-center ${
          dragOver
            ? 'border-[#3d879b] bg-[#3d879b]/10'
            : 'border-[#042e38]/25 bg-[#f4f6f8]'
        }`}
      >
        <div className="font-semibold text-sm text-[#042e38]">${title}</div>
        <div className="text-xs text-[#6e695e] mt-1">${hint}</div>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <label className="cursor-pointer px-3 py-1.5 rounded bg-white border border-[#042e38]/25 text-xs font-semibold text-[#042e38] hover:border-[#3d879b]">
            Parcourir un fichier
            <input
              type="file"
              accept=${accept || '*'}
              multiple
              className="hidden"
              onChange=${(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick=${() => onSimulateUpload([`Upload_Simule_${Date.now().toString().slice(-4)}.pdf`])}
            className="px-3 py-1.5 rounded bg-[#042e38]/10 text-xs font-semibold text-[#042e38] hover:bg-[#3d879b]/20"
          >
            Simuler dépôt
          </button>
        </div>
        ${safeFiles.length > 0 &&
        html`
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            ${safeFiles.map(
              (f, idx) => html`
                <span
                  key=${`${f}-${idx}`}
                  className="inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 rounded bg-white border border-[#3d879b]/40 text-[11px] text-[#042e38] max-w-full"
                >
                  <span className="truncate max-w-[180px]" title=${f}>✓ ${cleanFileLabel(f)}</span>
                  ${onRemoveFile &&
                  html`<button
                    type="button"
                    onClick=${() => onRemoveFile(idx)}
                    title="Supprimer ce fichier"
                    className="w-4 h-4 rounded-full inline-flex items-center justify-center text-[#6e695e] hover:bg-red-100 hover:text-red-700 font-bold leading-none"
                    aria-label="Supprimer ce fichier"
                  >
                    ×
                  </button>`}
                </span>
              `
            )}
          </div>
        `}
      </div>
    `;
  }

  function ProjectFormEditor({ initialProject, validators, materialsRatios, currentUser, onSave, onCancel, onPreview }) {
    const [activeTab, setActiveTab] = useState(1);
    const [form, setForm] = useState(() => JSON.parse(JSON.stringify(initialProject)));
    const [badgeInput, setBadgeInput] = useState('');
    const [showQrPreview, setShowQrPreview] = useState(false);
    const [uploadStatus, setUploadStatus] = useState('');
    const [aiModalOpen, setAiModalOpen] = useState(false);
    const [aiPrefillNotice, setAiPrefillNotice] = useState('');

    const QrCodeSvg = global.SIDICAM_ADMIN.QrCodeSvg;
    const AiPrefillModal = global.SIDICAM_ADMIN.AiPrefillModal;
    const validatorList = Array.isArray(validators) && validators.length > 0 ? validators : ENGINEERS_ONIGC;
    const role = (currentUser && currentUser.role) || 'admin';
    const canToggleOnigc = role === 'admin' || role === 'engineer';
    const canToggleOnac = role === 'admin' || role === 'onac';

    async function handleRealUpload(fileList, scope, onUploaded) {
      if (!fileList || fileList.length === 0) return;
      const uploader = global.SIDICAM_ADMIN.uploadFile;
      if (!uploader) return;
      setUploadStatus('Téléversement en cours...');
      try {
        const results = [];
        for (const file of Array.from(fileList)) {
          const uploaded = await uploader(file, scope);
          results.push(uploaded);
        }
        onUploaded(results);
        setUploadStatus(`✓ ${results.length} fichier(s) enregistré(s) sur le serveur.`);
      } catch (err) {
        setUploadStatus('Erreur upload : ' + err.message);
      }
    }

    function updateField(field, value) {
      setForm((prev) => ({ ...prev, [field]: value }));
    }

    function toggleArrayItem(field, item) {
      setForm((prev) => {
        const list = prev[field] || [];
        return {
          ...prev,
          [field]: list.includes(item) ? list.filter((x) => x !== item) : [...list, item],
        };
      });
    }

    const [caoFormat, setCaoFormat] = useState('dwg');
    const caoFormatsList =
      (global.SIDICAM_DATA && Array.isArray(global.SIDICAM_DATA.CAO_FORMAT_OPTIONS) && global.SIDICAM_DATA.CAO_FORMAT_OPTIONS) || [
        { key: 'dwg', label: 'AutoCAD (.dwg)', accept: '.dwg' },
        { key: 'rvt', label: 'Autodesk Revit (.rvt)', accept: '.rvt' },
        { key: 'pln', label: 'ArchiCAD (.pln)', accept: '.pln' },
        { key: 'dxf', label: 'DXF Universel (.dxf)', accept: '.dxf' },
        { key: 'ifc', label: 'BIM / IFC (.ifc)', accept: '.ifc' },
        { key: 'skp', label: 'SketchUp (.skp)', accept: '.skp' },
      ];

    function updateDeliverable(key, val) {
      setForm((prev) => ({
        ...prev,
        deliverables: { ...prev.deliverables, [key]: val },
      }));
    }

    function updateCaoFormat(fmtKey, val) {
      setForm((prev) => {
        const curDeliv = prev.deliverables || {};
        const prevMap =
          curDeliv.dwgFormats && typeof curDeliv.dwgFormats === 'object'
            ? { ...curDeliv.dwgFormats }
            : curDeliv.dwg
              ? { dwg: curDeliv.dwg }
              : {};
        if (val) prevMap[fmtKey] = val;
        else delete prevMap[fmtKey];
        const primary = prevMap.dwg || Object.values(prevMap)[0] || '';
        return {
          ...prev,
          deliverables: {
            ...curDeliv,
            dwg: primary,
            dwgFormats: prevMap,
          },
        };
      });
    }

    function updateDqeQty(key, val) {
      setForm((prev) => ({
        ...prev,
        dqeSource: 'manual',
        dqeQuantities: { ...prev.dqeQuantities, [key]: Number(val) || 0 },
      }));
    }

    function handleEstimateMaterialsAuto() {
      if (typeof estimateKeyMaterials !== 'function') return;
      const est = estimateKeyMaterials(
        {
          surfaceHabitable: form.surfaceHabitable,
          surfaceAnnexe: form.surfaceAnnexe,
          length: form.length,
          width: form.width,
          typologie: form.typology,
          systeme: form.constructiveSystem,
          sallesDeau: form.bathrooms,
          suitesParentales: form.suites,
        },
        materialsRatios || DEFAULT_MATERIALS_RATIOS
      );
      setForm((prev) => ({
        ...prev,
        dqeSource: 'ratio_auto',
        dqeQuantities: Object.assign({}, prev.dqeQuantities || {}, est),
      }));
    }

    function updateFlexOption(key, prop, val) {
      setForm((prev) => ({
        ...prev,
        flexOptions: {
          ...prev.flexOptions,
          [key]: { ...prev.flexOptions[key], [prop]: val },
        },
      }));
    }

    function addBadge() {
      const v = badgeInput.trim();
      if (!v) return;
      if (!form.badges.includes(v)) {
        updateField('badges', [...form.badges, v]);
      }
      setBadgeInput('');
    }

    function handleApplyAiPrefill({ proposed, media }) {
      setForm((prev) => {
        const next = Object.assign({}, prev, {
          name: proposed.name || prev.name,
          typology: proposed.typology || prev.typology,
          style: proposed.style || prev.style,
          badges: Array.isArray(proposed.badges) ? [...proposed.badges] : prev.badges,
          surfaceHabitable: Number(proposed.surfaceHabitable) || prev.surfaceHabitable,
          surfaceAnnexe: Number(proposed.surfaceAnnexe) >= 0 ? Number(proposed.surfaceAnnexe) : prev.surfaceAnnexe,
          roofType: proposed.roofType || prev.roofType,
          length: Number(proposed.length) || prev.length,
          width: Number(proposed.width) || prev.width,
          plotMinLength: Number(proposed.plotMinLength) || prev.plotMinLength,
          plotMinWidth: Number(proposed.plotMinWidth) || prev.plotMinWidth,
          bedrooms: Number(proposed.bedrooms) >= 0 ? Number(proposed.bedrooms) : prev.bedrooms,
          suites: Number(proposed.suites) >= 0 ? Number(proposed.suites) : prev.suites,
          bathrooms: Number(proposed.bathrooms) >= 0 ? Number(proposed.bathrooms) : prev.bathrooms,
          parking: Number(proposed.parking) >= 0 ? Number(proposed.parking) : prev.parking,
          constructiveSystem: proposed.constructiveSystem || prev.constructiveSystem,
          foundationType: proposed.foundationType || prev.foundationType,
          bioclimaticOptions: Array.isArray(proposed.bioclimaticOptions)
            ? [...proposed.bioclimaticOptions]
            : prev.bioclimaticOptions,
          gamme: proposed.gamme || prev.gamme || 'standard',
          priceFullPack: Number(proposed.priceFullPack) || prev.priceFullPack,
          priceCalcOnly: Number(proposed.priceCalcOnly) || prev.priceCalcOnly,
          priceArchiOnly: Number(proposed.priceArchiOnly) || prev.priceArchiOnly,
        });

        // Priority: explicit DQE AI extraction if provided, otherwise instant parametric ratios
        if (proposed.dqeSource === 'dqe_ai' && proposed.dqeQuantities) {
          next.dqeQuantities = {
            cementBags: Number(proposed.dqeQuantities.cementBags) || prev.dqeQuantities.cementBags || 0,
            steelKg: Number(proposed.dqeQuantities.steelKg) || prev.dqeQuantities.steelKg || 0,
            blocksCount: Number(proposed.dqeQuantities.blocksCount) || prev.dqeQuantities.blocksCount || 0,
            timberM3: Number(proposed.dqeQuantities.timberM3) || prev.dqeQuantities.timberM3 || 0,
          };
          next.dqeSource = 'dqe_ai';
        } else if (typeof estimateKeyMaterials === 'function') {
          const est = estimateKeyMaterials(
            {
              surfaceHabitable: next.surfaceHabitable,
              surfaceAnnexe: next.surfaceAnnexe,
              length: next.length,
              width: next.width,
              typologie: next.typology,
              systeme: next.constructiveSystem,
              sallesDeau: next.bathrooms,
              suitesParentales: next.suites,
            },
            materialsRatios || DEFAULT_MATERIALS_RATIOS
          );
          next.dqeQuantities = Object.assign({}, prev.dqeQuantities || {}, est);
          next.dqeSource = 'ratio_auto';
        }

        // Transfer media to Tab 4 without duplicates and without locking
        const isDefaultImg = !prev.mainImage || prev.mainImage === 'assets/plans/plan-mfoundi-btc.jpg';
        const normKey = (u) => cleanFileLabel(u).trim().toLowerCase();

        const seenUrls = new Set();
        const seenNames = new Set();
        const register = (u) => {
          if (!u) return;
          seenUrls.add(u);
          seenNames.add(normKey(u));
        };

        if (!isDefaultImg && prev.mainImage) register(prev.mainImage);
        (prev.gallery3d || []).forEach(register);
        (prev.blueprintFiles || []).forEach(register);

        const isDup = (u) => !u || seenUrls.has(u) || seenNames.has(normKey(u));

        const nextGallery = [...(prev.gallery3d || [])];
        const nextBlueprints = [...(prev.blueprintFiles || [])];

        if (media && media.mainImage) {
          if (isDefaultImg && !isDup(media.mainImage)) {
            next.mainImage = media.mainImage;
            register(media.mainImage);
          } else if (!isDup(media.mainImage)) {
            nextGallery.push(media.mainImage);
            register(media.mainImage);
          }
        }

        if (media && Array.isArray(media.gallery3d)) {
          media.gallery3d.forEach((u) => {
            if (!isDup(u)) {
              nextGallery.push(u);
              register(u);
            }
          });
        }

        if (media && Array.isArray(media.blueprintFiles)) {
          media.blueprintFiles.forEach((u) => {
            if (!isDup(u)) {
              nextBlueprints.push(u);
              register(u);
            }
          });
        }

        next.gallery3d = nextGallery;
        next.blueprintFiles = nextBlueprints;
        return next;
      });

      setAiModalOpen(false);
      setAiPrefillNotice(
        '✓ Onglets 1, 2, 3, 4 et 6 (tarifs matrice IA) pré-remplis. Vous pouvez tout modifier librement avant d’enregistrer.'
      );
    }

    const selectedEng = validatorList.find((e) => e.id === form.engineerId) || validatorList[0];

    return html`
      <div className="bg-white rounded-lg border border-[#042e38]/15 shadow-sm overflow-hidden">
        <!-- Editor Top Bar -->
        <div className="px-6 py-4 bg-[#042e38] text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-display text-xs tracking-widest text-[#3d879b] uppercase">
              FICHE PROJET SIDI-CAM · ÉDITEUR 6 ONGLETS
            </div>
            <h2 className="font-display text-xl uppercase mt-0.5">
              ${form.name || 'Nouveau projet architectural'} (${form.id})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            ${AiPrefillModal &&
            html`<button
              type="button"
              onClick=${() => setAiModalOpen(true)}
              className="px-3.5 py-1.5 rounded bg-[#3d879b] text-white text-xs font-semibold hover:bg-[#327283] transition shadow-sm"
            >
              ✨ Assistant IA (Auto-remplissage)
            </button>`}
            <button
              type="button"
              onClick=${onCancel}
              className="px-3 py-1.5 rounded border border-white/30 text-xs font-semibold hover:bg-white/10"
            >
              ← Retour à la liste
            </button>
          </div>
        </div>

        ${aiPrefillNotice &&
        html`
          <div className="px-6 py-2.5 bg-[#3d879b]/12 border-b border-[#3d879b]/25 flex items-center justify-between gap-3 text-xs font-semibold text-[#042e38]">
            <span>${aiPrefillNotice}</span>
            <button
              type="button"
              onClick=${() => setAiPrefillNotice('')}
              className="text-[#6e695e] hover:text-[#042e38] font-bold px-1"
              aria-label="Fermer la notification"
            >
              ×
            </button>
          </div>
        `}

        <!-- 6 Interactive Tabs -->
        <div className="flex overflow-x-auto border-b border-[#042e38]/15 bg-[#f4f6f8] px-4 pt-3 gap-1.5">
          ${TABS.map(
            (tab) => html`
              <button
                key=${tab.id}
                type="button"
                onClick=${() => setActiveTab(tab.id)}
                className=${`px-4 py-2.5 rounded-t-md text-xs font-bold whitespace-nowrap transition border-t-2 ${
                  activeTab === tab.id
                    ? 'bg-white text-[#042e38] border-t-[#3d879b] border-x border-[#042e38]/15 -mb-px'
                    : 'text-[#6e695e] border-transparent hover:text-[#042e38]'
                }`}
              >
                ${tab.label}
              </button>
            `
          )}
        </div>

        <!-- Tab Body -->
        <div className="p-6">
          ${activeTab === 1 &&
          html`
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Référence technique</label>
                <input
                  type="text"
                  value=${form.id}
                  onInput=${(e) => updateField('id', e.target.value)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm font-display"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Nom du plan</label>
                <input
                  type="text"
                  value=${form.name}
                  onInput=${(e) => updateField('name', e.target.value)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Typologie</label>
                <select
                  value=${form.typology}
                  onChange=${(e) => updateField('typology', e.target.value)}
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
                  value=${form.style}
                  onInput=${(e) => updateField('style', e.target.value)}
                  placeholder="Ex : Bioclimatique contemporain"
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Statut de publication</label>
                <select
                  value=${form.status}
                  onChange=${(e) => updateField('status', e.target.value)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm bg-white"
                >
                  <option value="brouillon">Brouillon</option>
                  <option value="publie">Publié sur le catalogue</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Badges techniques affichés</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value=${badgeInput}
                    onInput=${(e) => setBadgeInput(e.target.value)}
                    placeholder="Ajouter un badge (ex. BTC locale)"
                    className="flex-1 px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                  />
                  <button
                    type="button"
                    onClick=${addBadge}
                    className="px-3 py-2 rounded bg-[#042e38] text-white text-xs font-semibold"
                  >
                    + Ajouter
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  ${form.badges.map(
                    (b) => html`
                      <span
                        key=${b}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#3d879b]/15 text-[#042e38] text-xs font-semibold"
                      >
                        ${b}
                        <button
                          type="button"
                          onClick=${() => updateField('badges', form.badges.filter((x) => x !== b))}
                          className="text-[#6e695e] hover:text-[#042e38]"
                        >
                          ×
                        </button>
                      </span>
                    `
                  )}
                </div>
              </div>
            </div>
          `}

          ${activeTab === 2 &&
          html`
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Surface habitable (m²)</label>
                <input
                  type="number"
                  value=${form.surfaceHabitable}
                  onInput=${(e) => updateField('surfaceHabitable', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Surface annexe / vérandas (m²)</label>
                <input
                  type="number"
                  value=${form.surfaceAnnexe}
                  onInput=${(e) => updateField('surfaceAnnexe', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Type de toiture</label>
                <input
                  type="text"
                  value=${form.roofType}
                  onInput=${(e) => updateField('roofType', e.target.value)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Longueur bâti (m)</label>
                <input
                  type="number"
                  value=${form.length}
                  onInput=${(e) => updateField('length', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Largeur bâti (m)</label>
                <input
                  type="number"
                  value=${form.width}
                  onInput=${(e) => updateField('width', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Terrain min requis (L × l m)</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    value=${form.plotMinLength}
                    onInput=${(e) => updateField('plotMinLength', Number(e.target.value) || 0)}
                    placeholder="L min"
                    className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                  />
                  <input
                    type="number"
                    value=${form.plotMinWidth}
                    onInput=${(e) => updateField('plotMinWidth', Number(e.target.value) || 0)}
                    placeholder="l min"
                    className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Chambres</label>
                <input
                  type="number"
                  value=${form.bedrooms}
                  onInput=${(e) => updateField('bedrooms', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Suites parentales</label>
                <input
                  type="number"
                  value=${form.suites}
                  onInput=${(e) => updateField('suites', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Salles d'eau / WC</label>
                <input
                  type="number"
                  value=${form.bathrooms}
                  onInput=${(e) => updateField('bathrooms', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Places de parking</label>
                <input
                  type="number"
                  value=${form.parking}
                  onInput=${(e) => updateField('parking', Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm"
                />
              </div>
            </div>
          `}

          ${activeTab === 3 &&
          html`
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#042e38] mb-1">Système constructif principal</label>
                  <select
                    value=${form.constructiveSystem}
                    onChange=${(e) => updateField('constructiveSystem', e.target.value)}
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
                    value=${form.foundationType}
                    onChange=${(e) => updateField('foundationType', e.target.value)}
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
                <div className="space-y-2.5 bg-[#f4f6f8] p-4 rounded-md border border-[#042e38]/12">
                  ${BIOCLIMATIC_CHOICES.map(
                    (opt) => html`
                      <label key=${opt.id} className="flex items-center gap-2.5 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked=${(form.bioclimaticOptions || []).includes(opt.id)}
                          onChange=${() => toggleArrayItem('bioclimaticOptions', opt.id)}
                          className="w-4 h-4 accent-[#3d879b]"
                        />
                        <span>${opt.fr}</span>
                      </label>
                    `
                  )}
                </div>
              </div>
            </div>
          `}

          ${activeTab === 4 &&
          html`
            <div className="space-y-4">
              ${uploadStatus &&
              html`<div className="px-3.5 py-2 rounded bg-[#3d879b]/10 border border-[#3d879b]/35 text-xs font-semibold text-[#042e38]">
                ${uploadStatus}
              </div>`}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="space-y-3">
                  <${DropZone}
                    title="Image principale (Façade 3D)"
                    hint="Glissez un visuel JPG/PNG/SVG ici (stocké dans uploads/public)"
                    accept="image/*"
                    files=${form.mainImage ? [form.mainImage] : []}
                    onRemoveFile=${() => {
                      updateField('mainImage', '');
                      updateField('mainImagePosition', '50% 50%');
                    }}
                    onSimulateUpload=${(names, fileList) => {
                      if (fileList && fileList[0]) {
                        handleRealUpload([fileList[0]], 'public', (res) => {
                          if (res[0]) updateField('mainImage', res[0].url);
                        });
                      } else {
                        updateField('mainImage', 'assets/plans/plan-mfoundi-btc.jpg');
                      }
                    }}
                  />
                  <${ImageFocalPreview}
                    src=${form.mainImage}
                    alt=${form.name}
                    position=${form.mainImagePosition || '50% 50%'}
                    onChangePosition=${(pos) => updateField('mainImagePosition', pos)}
                  />
                </div>

                <div className="space-y-3">
                  <${DropZone}
                    title="Galerie vues 3D supplémentaires"
                    hint="Rendus intérieurs, patio, perspective nocturne"
                    accept="image/*"
                    files=${form.gallery3d}
                    onRemoveFile=${(idx) => {
                      updateField(
                        'gallery3d',
                        (form.gallery3d || []).filter((_, i) => i !== idx)
                      );
                    }}
                    onSimulateUpload=${(names, fileList) => {
                      if (fileList && fileList.length > 0) {
                        handleRealUpload(fileList, 'public', (res) => {
                          updateField('gallery3d', [...(form.gallery3d || []), ...res.map((r) => r.url)]);
                        });
                      } else {
                        updateField('gallery3d', [...(form.gallery3d || []), ...names]);
                      }
                    }}
                  />
                  ${(form.gallery3d || []).length > 0 &&
                  html`
                    <div className="grid grid-cols-2 gap-2">
                      ${(form.gallery3d || []).map(
                        (imgUrl, idx) => html`
                          <div key=${`${imgUrl}-${idx}`} className="relative rounded border border-[#042e38]/15 overflow-hidden aspect-video bg-[#042e38]">
                            ${isPreviewableImg(imgUrl)
                              ? html`<img src=${imgUrl} alt=${cleanFileLabel(imgUrl)} className="w-full h-full object-cover" />`
                              : html`<div className="w-full h-full flex items-center justify-center text-[10px] text-white/80 px-2 text-center">${cleanFileLabel(imgUrl)}</div>`}
                            <button
                              type="button"
                              onClick=${() =>
                                updateField(
                                  'gallery3d',
                                  (form.gallery3d || []).filter((_, i) => i !== idx)
                                )
                              }
                              title="Supprimer cette vue"
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white text-xs font-bold leading-none flex items-center justify-center shadow hover:bg-red-700"
                            >
                              ×
                            </button>
                          </div>
                        `
                      )}
                    </div>
                  `}
                </div>

                <div className="space-y-3">
                  <${DropZone}
                    title="Plans cotés filigranés (Aperçu client)"
                    hint="PDF / PNG avec filigrane Master Design"
                    accept=".pdf,image/*"
                    files=${form.blueprintFiles}
                    onRemoveFile=${(idx) => {
                      updateField(
                        'blueprintFiles',
                        (form.blueprintFiles || []).filter((_, i) => i !== idx)
                      );
                    }}
                    onSimulateUpload=${(names, fileList) => {
                      if (fileList && fileList.length > 0) {
                        handleRealUpload(fileList, 'public', (res) => {
                          updateField('blueprintFiles', [...(form.blueprintFiles || []), ...res.map((r) => r.url)]);
                        });
                      } else {
                        updateField('blueprintFiles', [...(form.blueprintFiles || []), ...names]);
                      }
                    }}
                  />
                  ${(form.blueprintFiles || []).length > 0 &&
                  html`
                    <div className="grid grid-cols-2 gap-2">
                      ${(form.blueprintFiles || []).map(
                        (bpUrl, idx) => html`
                          <div key=${`${bpUrl}-${idx}`} className="relative rounded border border-[#042e38]/15 overflow-hidden aspect-video bg-white">
                            ${isPreviewableImg(bpUrl)
                              ? html`<img src=${bpUrl} alt=${cleanFileLabel(bpUrl)} className="w-full h-full object-contain p-1" />`
                              : html`<div className="w-full h-full flex items-center justify-center text-[10px] text-[#042e38] font-semibold px-2 text-center bg-[#f4f6f8]">📐 ${cleanFileLabel(bpUrl)}</div>`}
                            <button
                              type="button"
                              onClick=${() =>
                                updateField(
                                  'blueprintFiles',
                                  (form.blueprintFiles || []).filter((_, i) => i !== idx)
                                )
                              }
                              title="Supprimer ce plan"
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white text-xs font-bold leading-none flex items-center justify-center shadow hover:bg-red-700"
                            >
                              ×
                            </button>
                          </div>
                        `
                      )}
                    </div>
                  `}
                </div>
              </div>
            </div>
          `}

          ${activeTab === 5 &&
          html`
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="text-xs font-bold uppercase text-[#3d879b] font-display">
                  Fichiers livrables du dossier client (stockage privé serveur)
                </div>

                ${uploadStatus &&
                html`<div className="px-3 py-2 rounded bg-[#3d879b]/10 border border-[#3d879b]/35 text-xs font-semibold text-[#042e38]">
                  ${uploadStatus}
                </div>`}

                ${Object.keys(DELIVERABLE_LABELS).map((key) => ({
                  key,
                  label: DELIVERABLE_LABELS[key],
                })).map(
                  (item) => {
                    if (item.key === 'dwg') {
                      const dwgMap =
                        form.deliverables && form.deliverables.dwgFormats && typeof form.deliverables.dwgFormats === 'object'
                          ? form.deliverables.dwgFormats
                          : form.deliverables && form.deliverables.dwg
                            ? { dwg: form.deliverables.dwg }
                            : {};
                      const uploadedEntries = Object.entries(dwgMap).filter(([, u]) => Boolean(u));
                      const activeMeta = caoFormatsList.find((f) => f.key === caoFormat) || caoFormatsList[0];
                      return html`
                        <div key=${item.key} className="p-3 rounded bg-[#f4f6f8] border border-[#042e38]/12 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-[#042e38]">${item.label}</div>
                              <div className="text-[11px] text-[#6e695e]">
                                Téléversez au moins 3 formats CAO au choix (${uploadedEntries.length} / 3+ fournis)
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <select
                                value=${caoFormat}
                                onChange=${(e) => setCaoFormat(e.target.value)}
                                className="px-2 py-1.5 rounded border border-[#042e38]/20 bg-white text-xs font-semibold text-[#042e38]"
                              >
                                ${caoFormatsList.map(
                                  (f) => html`<option key=${f.key} value=${f.key}>${f.label}</option>`
                                )}
                              </select>
                              <label className="cursor-pointer px-3 py-1.5 rounded bg-white border border-[#042e38]/20 text-xs font-semibold text-[#042e38] hover:border-[#3d879b]">
                                Uploader
                                <input
                                  type="file"
                                  accept=${activeMeta ? activeMeta.accept : '.dwg,.dxf,.rvt,.pln,.ifc,.skp'}
                                  className="hidden"
                                  onChange=${(e) => {
                                    if (e.target.files && e.target.files[0]) {
                                      const targetFmt = caoFormat;
                                      handleRealUpload([e.target.files[0]], 'deliverable', (res) => {
                                        if (res[0]) updateCaoFormat(targetFmt, res[0].url);
                                      });
                                    }
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            </div>
                          </div>

                          ${uploadedEntries.length > 0
                            ? html`
                                <div className="space-y-1.5 pt-1 border-t border-[#042e38]/10">
                                  ${uploadedEntries.map(([fmtKey, urlVal]) => {
                                    const fMeta = caoFormatsList.find((f) => f.key === fmtKey);
                                    const fLabel = fMeta ? fMeta.label : fmtKey.toUpperCase();
                                    const isUp = String(urlVal).startsWith('/api/deliverables/');
                                    return html`
                                      <div key=${fmtKey} className="flex items-center justify-between gap-2 text-xs bg-white px-2.5 py-1.5 rounded border border-[#042e38]/10">
                                        <div className="min-w-0 truncate">
                                          <span className="inline-block px-1.5 py-0.5 rounded bg-[#3d879b]/15 text-[#042e38] font-bold text-[10px] mr-1.5">
                                            ${fLabel}
                                          </span>
                                          ${isUp
                                            ? html`<a href=${urlVal} target="_blank" className="text-[#3d879b] underline">
                                                ✓ ${cleanFileLabel(urlVal)}
                                              </a>`
                                            : urlVal}
                                        </div>
                                        <button
                                          type="button"
                                          onClick=${() => updateCaoFormat(fmtKey, '')}
                                          title="Supprimer ce format CAO"
                                          className="px-1.5 py-0.5 rounded border border-red-200 text-xs font-bold text-red-600 hover:bg-red-50"
                                        >
                                          ×
                                        </button>
                                      </div>
                                    `;
                                  })}
                                </div>
                              `
                            : html`<div className="text-xs text-[#6e695e]">Aucun fichier CAO chargé</div>`}
                        </div>
                      `;
                    }

                    const currentVal = (form.deliverables && form.deliverables[item.key]) || '';
                    const isUploaded = currentVal.startsWith('/api/deliverables/');
                    return html`
                      <div key=${item.key} className="flex items-center justify-between gap-3 p-3 rounded bg-[#f4f6f8] border border-[#042e38]/12">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#042e38]">${item.label}</div>
                          <div className="text-xs text-[#6e695e] truncate">
                            ${isUploaded
                              ? html`<a href=${currentVal} target="_blank" className="text-[#3d879b] underline">
                                  ✓ ${cleanFileLabel(currentVal)}
                                </a>`
                              : currentVal || 'Aucun fichier chargé'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          ${currentVal &&
                          html`<button
                            type="button"
                            onClick=${() => updateDeliverable(item.key, '')}
                            title="Supprimer ce livrable"
                            className="px-2 py-1.5 rounded bg-white border border-red-200 text-xs font-bold text-red-600 hover:bg-red-50"
                          >
                            ×
                          </button>`}
                          <label className="cursor-pointer px-3 py-1.5 rounded bg-white border border-[#042e38]/20 text-xs font-semibold text-[#042e38] hover:border-[#3d879b]">
                            Uploader
                            <input
                              type="file"
                              className="hidden"
                              onChange=${(e) => {
                                if (e.target.files && e.target.files[0]) {
                                  handleRealUpload([e.target.files[0]], 'deliverable', (res) => {
                                    if (res[0]) updateDeliverable(item.key, res[0].url);
                                  });
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    `;
                  }
                )}
              </div>

              <div className="space-y-4">
                <div className="text-xs font-bold uppercase text-[#3d879b] font-display">
                  ${MODULE_NAMES.onigcValidation} · ${MODULE_NAMES.onacValidation} & Normes
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#042e38] mb-1">
                    Ingénieur (${MODULE_NAMES.onigcValidation}) / Architecte (${MODULE_NAMES.onacValidation})
                  </label>
                  <select
                    value=${form.engineerId}
                    onChange=${(e) => updateField('engineerId', e.target.value)}
                    className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm bg-white"
                  >
                    ${validatorList.map(
                      (eng) => html`
                        <option key=${eng.id} value=${eng.id}>
                          [${eng.order || 'ONIGC'}] ${eng.name} — ${eng.reg}
                        </option>
                      `
                    )}
                  </select>
                </div>

                <div className="space-y-2.5">
                  <label
                    className=${`flex items-center gap-2.5 text-sm font-semibold text-[#042e38] ${
                      canToggleOnigc ? 'cursor-pointer' : 'opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled=${!canToggleOnigc}
                      checked=${Boolean(form.onigcValidated)}
                      onChange=${(e) => canToggleOnigc && updateField('onigcValidated', e.target.checked)}
                      className="w-4 h-4 accent-[#3d879b]"
                    />
                    <span>
                      Dossier visé — ${MODULE_NAMES.onigcValidation} / Normes CEMAC
                      ${!canToggleOnigc
                        ? html`<span className="ml-1.5 text-[11px] font-normal text-[#6e695e]">
                            (Réservé aux validateurs ${MODULE_NAMES.onigcValidation})
                          </span>`
                        : null}
                    </span>
                  </label>

                  <label
                    className=${`flex items-center gap-2.5 text-sm font-semibold text-[#042e38] ${
                      canToggleOnac ? 'cursor-pointer' : 'opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled=${!canToggleOnac}
                      checked=${Boolean(form.onacValidated)}
                      onChange=${(e) => canToggleOnac && updateField('onacValidated', e.target.checked)}
                      className="w-4 h-4 accent-[#3d879b]"
                    />
                    <span>
                      Dossier visé — ${MODULE_NAMES.onacValidation}
                      ${!canToggleOnac
                        ? html`<span className="ml-1.5 text-[11px] font-normal text-[#6e695e]">
                            (Réservé aux validateurs ${MODULE_NAMES.onacValidation})
                          </span>`
                        : null}
                    </span>
                  </label>
                </div>

                <div>
                  <div className="text-xs font-bold text-[#042e38] mb-2">Normes applicables</div>
                  <div className="flex flex-wrap gap-2">
                    ${NORMS_CHOICES.map(
                      (n) => html`
                        <label key=${n} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#f4f6f8] border border-[#042e38]/15 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked=${(form.norms || []).includes(n)}
                            onChange=${() => toggleArrayItem('norms', n)}
                            className="accent-[#3d879b]"
                          />
                          <span>${n}</span>
                        </label>
                      `
                    )}
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick=${() => setShowQrPreview((v) => !v)}
                    className="px-4 py-2 rounded bg-[#042e38] text-white text-xs font-semibold hover:bg-[#3d879b]"
                  >
                    ${showQrPreview ? 'Masquer l’aperçu QR Code' : 'Générer un aperçu du certificat QR Code'}
                  </button>

                  ${showQrPreview &&
                  html`
                    <div className="mt-3 p-4 rounded-md bg-[#f4f6f8] border border-[#3d879b] flex flex-wrap items-center gap-4">
                      <${QrCodeSvg} code=${form.qrCodeId || form.id} size=${96} />
                      <div className="text-xs">
                        <div className="font-display text-sm text-[#042e38]">CERTIFICAT SIDI-CAM · ${form.qrCodeId}</div>
                        <div className="text-[#333334] font-semibold mt-0.5">${form.name} (${form.id})</div>
                        <div className="text-[#6e695e] mt-0.5">${selectedEng.name} · ${selectedEng.reg}</div>
                        <div className="text-[#3d879b] font-semibold mt-1">${MODULE_NAMES.municipalityVerifier} · Master Design SARL</div>
                        <a
                          href=${`verify.html?qr=${encodeURIComponent(form.qrCodeId || form.id)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block mt-2 px-2.5 py-1 rounded bg-[#042e38] text-white text-[11px] font-semibold hover:bg-[#3d879b]"
                        >
                          Ouvrir la fiche ${MODULE_NAMES.municipalityVerifier} ↗
                        </a>
                      </div>
                    </div>
                  `}
                </div>
              </div>
            </div>
          `}

          ${activeTab === 6 &&
          html`
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="text-xs font-bold uppercase text-[#3d879b] font-display">
                  Tarification du dossier (FCFA) & Quantités DQE
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#042e38] mb-1">
                      Dossier Complet Prêt à Bâtir (FCFA)
                    </label>
                    <input
                      type="number"
                      step=${PACK_PRICING_DEFAULTS.step}
                      value=${form.priceFullPack}
                      onInput=${(e) => updateField('priceFullPack', Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm font-display"
                    />
                    <div className="text-[11px] text-[#6e695e] mt-1">${formatUSD(form.priceFullPack)}</div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#042e38] mb-1">
                      Plans architecturaux seuls (FCFA)
                    </label>
                    <input
                      type="number"
                      step=${PACK_PRICING_DEFAULTS.step}
                      value=${form.priceArchiOnly || computeFormulaPrice(form, 'archi')}
                      onInput=${(e) => updateField('priceArchiOnly', Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm font-display"
                    />
                    <div className="text-[11px] text-[#6e695e] mt-1">
                      ${formatUSD(form.priceArchiOnly || computeFormulaPrice(form, 'archi'))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#042e38] mb-1">
                      Note de calcul Structure & DQE seuls (FCFA)
                    </label>
                    <input
                      type="number"
                      step=${PACK_PRICING_DEFAULTS.step}
                      value=${form.priceCalcOnly}
                      onInput=${(e) => updateField('priceCalcOnly', Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm font-display"
                    />
                    <div className="text-[11px] text-[#6e695e] mt-1">${formatUSD(form.priceCalcOnly)}</div>
                  </div>
                </div>

                <div className="p-4 rounded-md bg-[#f4f6f8] border border-[#042e38]/12 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#042e38]">
                        Quantités matériaux clés (alimentent le simulateur client)
                      </span>
                      <span
                        className=${`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          form.dqeSource === 'ratio_auto'
                            ? 'bg-[#3d879b] text-white'
                            : form.dqeSource === 'dqe_ai'
                            ? 'bg-[#042e38] text-white'
                            : 'bg-[#042e38]/10 text-[#042e38]'
                        }`}
                      >
                        ${form.dqeSource === 'ratio_auto'
                          ? 'Ratio auto'
                          : form.dqeSource === 'dqe_ai'
                          ? 'DQE IA'
                          : 'Manuel'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick=${handleEstimateMaterialsAuto}
                      className="px-3 py-1.5 rounded bg-[#3d879b] text-white text-[11px] font-semibold hover:bg-[#042e38] transition"
                    >
                      ⚡ Estimer automatiquement (d'après onglets 2 &amp; 3)
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#6e695e] mb-1">Ciment (sacs 50 kg)</label>
                      <input
                        type="number"
                        value=${form.dqeQuantities.cementBags}
                        onInput=${(e) => updateDqeQty('cementBags', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6e695e] mb-1">Acier HA (kg)</label>
                      <input
                        type="number"
                        value=${form.dqeQuantities.steelKg}
                        onInput=${(e) => updateDqeQty('steelKg', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6e695e] mb-1">Blocs BTC / Parpaings (unités)</label>
                      <input
                        type="number"
                        value=${form.dqeQuantities.blocksCount}
                        onInput=${(e) => updateDqeQty('blocksCount', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6e695e] mb-1">Bois de charpente (m³)</label>
                      <input
                        type="number"
                        step="0.5"
                        value=${form.dqeQuantities.timberM3}
                        onInput=${(e) => updateDqeQty('timberM3', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6e695e] mb-1">Sable (m³)</label>
                      <input
                        type="number"
                        step="0.5"
                        value=${form.dqeQuantities.sable_m3 ?? ''}
                        placeholder="Auto"
                        onInput=${(e) => updateDqeQty('sable_m3', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6e695e] mb-1">Gravier (m³)</label>
                      <input
                        type="number"
                        step="0.5"
                        value=${form.dqeQuantities.gravier_m3 ?? ''}
                        placeholder="Auto"
                        onInput=${(e) => updateDqeQty('gravier_m3', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6e695e] mb-1">Toiture (m²)</label>
                      <input
                        type="number"
                        step="0.5"
                        value=${form.dqeQuantities.toiture_m2 ?? ''}
                        placeholder="Auto"
                        onInput=${(e) => updateDqeQty('toiture_m2', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6e695e] mb-1">Carrelage (m²)</label>
                      <input
                        type="number"
                        value=${form.dqeQuantities.carrelage_m2 ?? ''}
                        placeholder="Auto"
                        onInput=${(e) => updateDqeQty('carrelage_m2', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6e695e] mb-1">Peinture (pots 25 kg)</label>
                      <input
                        type="number"
                        value=${form.dqeQuantities.peinture_pots_25kg ?? ''}
                        placeholder="Auto"
                        onInput=${(e) => updateDqeQty('peinture_pots_25kg', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6e695e] mb-1">Points électriques</label>
                      <input
                        type="number"
                        value=${form.dqeQuantities.points_electriques ?? ''}
                        placeholder="Auto"
                        onInput=${(e) => updateDqeQty('points_electriques', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6e695e] mb-1">Kits plomberie / sanitaires</label>
                      <input
                        type="number"
                        value=${form.dqeQuantities.kits_plomberie_sanitaires ?? ''}
                        placeholder="Auto"
                        onInput=${(e) => updateDqeQty('kits_plomberie_sanitaires', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase text-[#3d879b] font-display mb-3">
                  Activation & tarifs ${MODULE_NAMES.flexPlan} (${FLEXPLAN_BOUNDS.min} à ${FLEXPLAN_BOUNDS.max} FCFA)
                </div>
                <div className="space-y-3">
                  ${Object.keys(form.flexOptions).map((key) => {
                    const opt = form.flexOptions[key];
                    return html`
                      <div key=${key} className="flex items-center justify-between gap-3 p-3 rounded border border-[#042e38]/15 bg-[#f4f6f8]">
                        <label className="flex items-center gap-2.5 text-sm font-semibold text-[#042e38] cursor-pointer">
                          <input
                            type="checkbox"
                            checked=${opt.active}
                            onChange=${(e) => updateFlexOption(key, 'active', e.target.checked)}
                            className="w-4 h-4 accent-[#3d879b]"
                          />
                          <span>${opt.label}</span>
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min=${FLEXPLAN_BOUNDS.min}
                            max=${FLEXPLAN_BOUNDS.max}
                            step=${FLEXPLAN_BOUNDS.step}
                            value=${opt.price}
                            onInput=${(e) => updateFlexOption(key, 'price', Number(e.target.value) || 0)}
                            className="w-28 px-2.5 py-1.5 rounded border border-[#042e38]/25 bg-white text-sm font-display text-right"
                          />
                          <span className="text-xs text-[#6e695e] whitespace-nowrap">FCFA (${formatUSD(opt.price)})</span>
                        </div>
                      </div>
                    `;
                  })}
                </div>
              </div>
            </div>
          `}
        </div>

        <!-- Bottom Action Bar -->
        <div className="px-6 py-4 bg-[#f4f6f8] border-t border-[#042e38]/15 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#6e695e] flex flex-wrap items-center gap-2">
            <span>Dossier complet : <${DualPrice} amount=${form.priceFullPack} /></span>
            <span>·</span>
            <span>Plans archi seuls : <${DualPrice} amount=${form.priceArchiOnly || computeFormulaPrice(form, 'archi')} /></span>
            <span>·</span>
            <span>Structure & DQE seuls : <${DualPrice} amount=${form.priceCalcOnly} /></span>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick=${() => onSave({ ...form, status: 'brouillon' })}
              className="px-4 py-2 rounded border border-[#042e38]/25 bg-white text-[#042e38] text-xs sm:text-sm font-semibold hover:border-[#042e38]"
            >
              Enregistrer le brouillon
            </button>
            <button
              type="button"
              onClick=${() => onPreview(form)}
              className="px-4 py-2 rounded border border-[#3d879b] bg-white text-[#3d879b] text-xs sm:text-sm font-semibold hover:bg-[#3d879b]/10"
            >
              Prévisualiser la fiche publique
            </button>
            <button
              type="button"
              onClick=${() => onSave({ ...form, status: 'publie' })}
              className="px-4 py-2 rounded bg-[#3d879b] text-white text-xs sm:text-sm font-semibold hover:bg-[#327283]"
            >
              Publier sur le catalogue
            </button>
          </div>
        </div>

        ${aiModalOpen &&
        AiPrefillModal &&
        html`<${AiPrefillModal}
          existingMedia=${{
            mainImage: form.mainImage,
            gallery3d: form.gallery3d,
            blueprintFiles: form.blueprintFiles,
          }}
          currentUser=${currentUser}
          onClose=${() => setAiModalOpen(false)}
          onApplyPrefill=${handleApplyAiPrefill}
        />`}
      </div>
    `;
  }

  global.SIDICAM_ADMIN.ProjectFormEditor = ProjectFormEditor;
})(window);
