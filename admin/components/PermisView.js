(function (global) {
  'use strict';

  const { useState, useEffect, useRef } = global.React;
  const html = global.htm.bind(global.React.createElement);
  const pricingLib = global.SIDICAM_PRICING || {};

  function formatMoneyDual(fcfa) {
    if (typeof pricingLib.formatDualPriceText === 'function') {
      return pricingLib.formatDualPriceText(Number(fcfa || 0));
    }
    return `${Math.round(Number(fcfa || 0)).toLocaleString('fr-FR')} FCFA`;
  }

  const STATUS_META = {
    brouillon: { label: 'Brouillon', bg: 'bg-[#939598]/15', text: 'text-[#333334]', marker: '#939598' },
    a_completer: { label: 'À compléter', bg: 'bg-[#6e695e]/15', text: 'text-[#042e38]', marker: '#6e695e' },
    depose: { label: 'Déposé (Complet)', bg: 'bg-[#042e38]/12', text: 'text-[#042e38]', marker: '#042e38' },
    en_instruction: { label: 'En instruction', bg: 'bg-[#042e38]/15', text: 'text-[#042e38]', marker: '#042e38' },
    valide: { label: 'Validé', bg: 'bg-[#3d879b]/15', text: 'text-[#042e38]', marker: '#3d879b' },
    rejete: { label: 'Rejeté', bg: 'bg-red-100', text: 'text-red-800', marker: '#b91c1c' },
  };

  const DEFAULT_TEMPLATES = {
    implanter: [
      { key: 'demande_timbree', label: 'Demande timbrée sur formulaire administratif', copies: '2 exemplaires' },
      { key: 'certificat_urbanisme', label: 'Certificat d’urbanisme', copies: '2 exemplaires' },
      { key: 'attestation_jouissance', label: 'Attestation de jouissance paisible (chef de quartier + 2 riverains)', copies: '2 exemplaires' },
      { key: 'plan_situation', label: 'Plan de situation de la parcelle', copies: '2 exemplaires' },
      { key: 'plan_sommaire', label: 'Plan sommaire de la construction (pré-remplissable depuis SIDI-CAM)', copies: '2 exemplaires' },
      { key: 'devis_photos', label: 'Devis sommaire descriptif et estimatif + photos du site', copies: '2 exemplaires' },
    ],
    batir: [
      { key: 'demande_timbree', label: 'Demande timbrée sur formulaire administratif', copies: 'Dossier complet' },
      { key: 'titre_foncier', label: 'Titre foncier (ou certificat de propriété)', copies: 'Copie certifiée' },
      { key: 'certificat_urbanisme', label: 'Certificat d’urbanisme', copies: 'En cours de validité' },
      { key: 'plans_archi_onac', label: 'Plans architecturaux complets signés (visa validation ONAC)', copies: 'Jeu complet' },
      { key: 'plans_structure_onigc', label: 'Plans de structure / note de calcul signés (visa validation ONIGC)', copies: 'Jeu complet' },
      { key: 'devis_photos', label: 'Devis descriptif et estimatif + photos du site', copies: 'Dossier chiffré' },
    ],
  };

  function addDays(dateStr, days) {
    if (!dateStr) return '';
    const d = new Date(`${dateStr}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return '';
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function buildPiecesForType(typePermis, prevPieces, templates) {
    const tplMap = templates || DEFAULT_TEMPLATES;
    const list = tplMap[typePermis === 'batir' ? 'batir' : 'implanter'] || DEFAULT_TEMPLATES.implanter;
    const byKey = new Map((Array.isArray(prevPieces) ? prevPieces : []).map((p) => [p.key, p]));
    return list.map((def) => {
      const prev = byKey.get(def.key) || {};
      return {
        key: def.key,
        label: def.label,
        copies: def.copies,
        status: prev.status || 'manquant',
        fileUrl: prev.fileUrl || '',
        fileName: prev.fileName || '',
        uploadedAt: prev.uploadedAt || '',
      };
    });
  }

  function createEmptyDraft(templates) {
    const today = new Date().toISOString().slice(0, 10);
    return {
      id: '',
      numeroDossier: '',
      projetId: '',
      orderId: '',
      typePermis: 'implanter',
      mairieCible: 'Mairie de Yaoundé 5',
      demandeurNom: '',
      demandeurContact: '',
      lat: '',
      lng: '',
      statut: 'a_completer',
      montantEstimeTravaux: 0,
      dateDepot: '',
      dateEcheanceInstruction: '',
      delaiCompletudeJours: 14,
      dateLimiteCompletude: addDays(today, 14),
      qrCodeToken: '',
      notes: '',
      pieces: buildPiecesForType('implanter', [], templates),
    };
  }

  function draftFromDossier(d, templates) {
    return {
      id: d.id,
      numeroDossier: d.numeroDossier || '',
      projetId: d.projetId || '',
      orderId: d.orderId || '',
      typePermis: d.typePermis === 'batir' ? 'batir' : 'implanter',
      mairieCible: d.mairieCible || 'Mairie de Yaoundé 5',
      demandeurNom: d.demandeurNom || '',
      demandeurContact: d.demandeurContact || '',
      lat: d.coordonneesGps && d.coordonneesGps.lat != null ? String(d.coordonneesGps.lat) : '',
      lng: d.coordonneesGps && d.coordonneesGps.lng != null ? String(d.coordonneesGps.lng) : '',
      statut: d.statut || 'a_completer',
      montantEstimeTravaux: Number(d.montantEstimeTravaux || 0),
      dateDepot: d.dateDepot || '',
      dateEcheanceInstruction: d.dateEcheanceInstruction || '',
      delaiCompletudeJours: Number(d.delaiCompletudeJours || 14),
      dateLimiteCompletude: d.dateLimiteCompletude || '',
      qrCodeToken: d.qrCodeToken || '',
      notes: d.notes || '',
      pieces: buildPiecesForType(d.typePermis, d.pieces, templates),
    };
  }

  function ensureLeafletLoaded() {
    if (global.L) return Promise.resolve(global.L);
    if (global.__sidiLeafletPromise) return global.__sidiLeafletPromise;

    global.__sidiLeafletPromise = new Promise((resolve, reject) => {
      if (!document.getElementById('sidi-leaflet-css')) {
        const link = document.createElement('link');
        link.id = 'sidi-leaflet-css';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.async = true;
      script.onload = () => (global.L ? resolve(global.L) : reject(new Error('Leaflet indisponible.')));
      script.onerror = () => reject(new Error('Impossible de charger Leaflet.js.'));
      document.body.appendChild(script);
    });
    return global.__sidiLeafletPromise;
  }

  function PermisSigMap({ dossiers, onSelectDossier }) {
    const mapHostRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const [mapState, setMapState] = useState('loading');
    const [mapError, setMapError] = useState('');

    const geoDossiers = (dossiers || []).filter(
      (d) => d.coordonneesGps && Number.isFinite(d.coordonneesGps.lat) && Number.isFinite(d.coordonneesGps.lng)
    );

    useEffect(() => {
      let cancelled = false;
      ensureLeafletLoaded()
        .then((L) => {
          if (cancelled || !mapHostRef.current) return;
          setMapState('ready');
          if (mapInstanceRef.current) {
            mapInstanceRef.current.remove();
            mapInstanceRef.current = null;
          }
          const map = L.map(mapHostRef.current).setView([3.8667, 11.5167], 12);
          mapInstanceRef.current = map;

          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap',
          }).addTo(map);

          const bounds = [];
          geoDossiers.forEach((d) => {
            const meta = STATUS_META[d.statut] || STATUS_META.brouillon;
            const latlng = [d.coordonneesGps.lat, d.coordonneesGps.lng];
            bounds.push(latlng);
            const marker = L.circleMarker(latlng, {
              radius: 9,
              color: '#ffffff',
              weight: 2,
              fillColor: meta.marker,
              fillOpacity: 0.92,
            }).addTo(map);

            const typeLabel = d.typePermis === 'batir' ? 'Permis de bâtir' : "Permis d'implanter";
            const verifyUrl =
              global.SIDICAM_QR && typeof global.SIDICAM_QR.buildPermisVerifyUrl === 'function'
                ? global.SIDICAM_QR.buildPermisVerifyUrl(d.qrCodeToken)
                : `verify-permis.html?token=${encodeURIComponent(d.qrCodeToken || '')}`;

            marker.bindPopup(
              `<div style="font-family:system-ui,sans-serif;min-width:190px;">
                <div style="font-weight:700;color:#042e38;margin-bottom:2px;">${d.numeroDossier}</div>
                <div style="font-size:12px;color:#3d879b;font-weight:600;">${typeLabel} · ${meta.label}</div>
                <div style="font-size:12px;color:#333334;margin-top:4px;">${d.mairieCible}</div>
                ${d.demandeurNom ? `<div style="font-size:11px;color:#6e695e;">Demandeur : ${d.demandeurNom}</div>` : ''}
                <div style="margin-top:8px;display:flex;gap:8px;">
                  <a href="${verifyUrl}" target="_blank" rel="noopener" style="font-size:11px;color:#3d879b;font-weight:700;text-decoration:underline;">Vérifier ↗</a>
                </div>
              </div>`
            );
            marker.on('dblclick', () => onSelectDossier && onSelectDossier(d));
          });

          if (bounds.length === 1) {
            map.setView(bounds[0], 14);
          } else if (bounds.length > 1) {
            map.fitBounds(bounds, { padding: [32, 32] });
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setMapState('error');
            setMapError(err.message || 'Carte SIG indisponible.');
          }
        });

      return () => {
        cancelled = true;
        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }
      };
    }, [dossiers]);

    return html`
      <div className="bg-white rounded-lg border border-[#042e38]/15 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg text-[#042e38] uppercase">
              Vue SIG légère — Géolocalisation des Permis (${geoDossiers.length} géoréférencés)
            </h3>
            <p className="text-xs text-[#6e695e]">
              Chargement à la demande (Leaflet.js). Seuls les dossiers avec coordonnées GPS apparaissent sur la carte.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#3d879b]/15 text-[#042e38] font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3d879b]"></span> Validé
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#042e38]/10 text-[#042e38] font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-[#042e38]"></span> En instruction
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-100 text-red-800 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-red-700"></span> Rejeté
            </span>
          </div>
        </div>

        ${mapState === 'error' &&
        html`<div className="p-4 rounded bg-red-50 border border-red-200 text-xs text-red-800">${mapError}</div>`}

        <div
          ref=${mapHostRef}
          className="w-full h-[380px] rounded-lg border border-[#042e38]/15 bg-[#f5f7f8]"
        ></div>
      </div>
    `;
  }

  function PermisView({ projects, currentUser }) {
    const [dossiers, setDossiers] = useState([]);
    const [templates, setTemplates] = useState(DEFAULT_TEMPLATES);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [mode, setMode] = useState('list'); // 'list' | 'form' | 'sig' | 'bank'
    const [typeFilter, setTypeFilter] = useState('all');
    const [draft, setDraft] = useState(() => createEmptyDraft(DEFAULT_TEMPLATES));
    const [saving, setSaving] = useState(false);
    const [uploadingKey, setUploadingKey] = useState('');
    const [saveMsg, setSaveMsg] = useState('');
    const [mairieAccounts, setMairieAccounts] = useState([]);
    const [bankDraft, setBankDraft] = useState({
      mairieNom: 'Mairie de Yaoundé 5',
      banqueNom: 'Trésor Public / CCA Bank Cameroun',
      intituleCompte: 'Recette Municipale — Mairie de Yaoundé 5',
      ribIban: '',
      codeGuichet: 'YDE5-REC',
      fraisTimbreFcfa: 3000,
      fraisVisiteImplanterFcfa: 15000,
      fraisVisiteBatirFcfa: 25000,
    });

    async function fetchDossiers() {
      setLoading(true);
      setError('');
      try {
        const [resPermis, resAcc] = await Promise.all([fetch('/api/permis'), fetch('/api/mairie/accounts')]);
        const data = await resPermis.json();
        if (!resPermis.ok) throw new Error(data.error || 'Chargement impossible.');
        setDossiers(Array.isArray(data.dossiers) ? data.dossiers : []);
        if (data.templates) setTemplates(data.templates);
        if (resAcc.ok) {
          const accData = await resAcc.json();
          const list = Array.isArray(accData.accounts) ? accData.accounts : [];
          setMairieAccounts(list);
          if (list[0]) setBankDraft(list[0]);
        }
      } catch (err) {
        setError(err.message || 'Erreur lors du chargement des dossiers permis.');
      } finally {
        setLoading(false);
      }
    }

    async function handleSaveMairieAccount(e) {
      e.preventDefault();
      setError('');
      setSaveMsg('');
      try {
        const res = await fetch('/api/mairie/accounts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bankDraft),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Enregistrement impossible.');
        setSaveMsg(`Compte bancaire enregistré pour ${data.account.mairieNom}.`);
        await fetchDossiers();
      } catch (err) {
        setError(err.message || 'Erreur lors de la sauvegarde du compte Mairie.');
      }
    }

    async function handleConfirmMairiePayment(paymentId) {
      try {
        const res = await fetch('/api/mairie/payments/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentId }),
        });
        if (!res.ok) throw new Error('Confirmation refusée.');
        await fetchDossiers();
      } catch (err) {
        setError(err.message || 'Impossible de confirmer le paiement Mairie.');
      }
    }

    useEffect(() => {
      fetchDossiers();
    }, []);

    function handleNewDossier() {
      setDraft(createEmptyDraft(templates));
      setSaveMsg('');
      setError('');
      setMode('form');
    }

    function handleEditDossier(d) {
      setDraft(draftFromDossier(d, templates));
      setSaveMsg('');
      setError('');
      setMode('form');
    }

    function handleTypeSwitch(nextType) {
      setDraft((prev) => {
        const defaultDays = nextType === 'implanter' ? 15 : 45;
        const nextEcheance = prev.dateDepot ? addDays(prev.dateDepot, defaultDays) : prev.dateEcheanceInstruction;
        return {
          ...prev,
          typePermis: nextType,
          dateEcheanceInstruction: nextEcheance,
          pieces: buildPiecesForType(nextType, prev.pieces, templates),
        };
      });
    }

    function handlePrefillFromProject() {
      const proj = (projects || []).find((p) => p.id === draft.projetId);
      if (!proj) return;
      const estimatedBudget =
        Number(proj.pricing && proj.pricing.packComplet) ||
        Number(proj.estimatedCost || 0) * 100 ||
        15000000;
      const mainImg = proj.mainImage || (Array.isArray(proj.gallery) && proj.gallery[0]) || '';
      setDraft((prev) => {
        const nextPieces = prev.pieces.map((pc) => {
          if (pc.key === 'plan_sommaire' && !pc.fileUrl && !pc.fileName) {
            return {
              ...pc,
              status: 'fourni',
              fileUrl: mainImg,
              fileName: `${proj.id} — Plan sommaire`,
            };
          }
          if (pc.key === 'devis_photos' && !pc.fileUrl && !pc.fileName) {
            return {
              ...pc,
              status: 'fourni',
              fileUrl: mainImg,
              fileName: `${proj.id} — Devis sommaire & photos`,
            };
          }
          return pc;
        });
        return {
          ...prev,
          montantEstimeTravaux: prev.montantEstimeTravaux > 0 ? prev.montantEstimeTravaux : estimatedBudget,
          notes:
            prev.notes ||
            `Pré-rempli depuis la fiche ${proj.id} (${proj.name || ''}) — Surface ${proj.surface || '—'} m².`,
          pieces: nextPieces,
        };
      });
      setSaveMsg(`Données pré-remplies depuis la fiche ${proj.id}.`);
    }

    async function handleUploadPiece(pieceKey, file) {
      if (!file) return;
      setUploadingKey(pieceKey);
      setError('');
      try {
        const res = await fetch(`/api/uploads?scope=permis&filename=${encodeURIComponent(file.name)}`, {
          method: 'POST',
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
          body: file,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Échec du téléversement.');
        setDraft((prev) => ({
          ...prev,
          pieces: prev.pieces.map((pc) =>
            pc.key === pieceKey
              ? {
                  ...pc,
                  status: pc.status === 'valide' ? 'valide' : 'fourni',
                  fileUrl: data.url,
                  fileName: data.originalName || data.filename,
                  uploadedAt: new Date().toISOString().slice(0, 10),
                }
              : pc
          ),
        }));
      } catch (err) {
        setError(err.message || 'Erreur lors du téléversement de la pièce.');
      } finally {
        setUploadingKey('');
      }
    }

    function handleClearPieceFile(pieceKey) {
      setDraft((prev) => ({
        ...prev,
        pieces: prev.pieces.map((pc) =>
          pc.key === pieceKey
            ? { ...pc, status: 'manquant', fileUrl: '', fileName: '', uploadedAt: '' }
            : pc
        ),
      }));
    }

    async function handleSaveDossier(e) {
      e.preventDefault();
      setSaving(true);
      setError('');
      setSaveMsg('');
      try {
        const gps =
          draft.lat.trim() && draft.lng.trim()
            ? { lat: Number(draft.lat), lng: Number(draft.lng) }
            : null;
        const payload = {
          numeroDossier: draft.numeroDossier.trim(),
          projetId: draft.projetId,
          orderId: draft.orderId.trim(),
          typePermis: draft.typePermis,
          mairieCible: draft.mairieCible.trim() || 'Mairie de Yaoundé 5',
          demandeurNom: draft.demandeurNom.trim(),
          demandeurContact: draft.demandeurContact.trim(),
          coordonneesGps: gps,
          statut: draft.statut,
          montantEstimeTravaux: Number(draft.montantEstimeTravaux || 0),
          dateDepot: draft.dateDepot,
          dateEcheanceInstruction: draft.dateEcheanceInstruction,
          delaiCompletudeJours: Number(draft.delaiCompletudeJours || 14),
          dateLimiteCompletude: draft.dateLimiteCompletude,
          notes: draft.notes,
          pieces: draft.pieces,
        };
        const isEdit = Boolean(draft.id);
        const res = await fetch(isEdit ? `/api/permis/${encodeURIComponent(draft.id)}` : '/api/permis', {
          method: isEdit ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Enregistrement impossible.');
        const saved = data.dossier;
        setDossiers((prev) =>
          isEdit ? prev.map((d) => (d.id === saved.id ? saved : d)) : [saved, ...prev]
        );
        setDraft(draftFromDossier(saved, templates));
        setSaveMsg(`Dossier ${saved.numeroDossier} enregistré (QR : ${saved.qrCodeToken}).`);
      } catch (err) {
        setError(err.message || 'Erreur lors de la sauvegarde.');
      } finally {
        setSaving(false);
      }
    }

    async function handleDeleteDossier(id) {
      if (!global.confirm('Supprimer définitivement ce dossier de permis ?')) return;
      try {
        const res = await fetch(`/api/permis/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Suppression refusée.');
        setDossiers((prev) => prev.filter((d) => d.id !== id));
        if (draft.id === id) setMode('list');
      } catch (err) {
        setError(err.message || 'Impossible de supprimer.');
      }
    }

    const filtered =
      typeFilter === 'all' ? dossiers : dossiers.filter((d) => d.typePermis === typeFilter);
    const providedCount = draft.pieces.filter((p) => p.status === 'fourni' || p.status === 'valide').length;
    const progressPct = draft.pieces.length ? Math.round((providedCount / draft.pieces.length) * 100) : 0;
    const taxe1Pct = Math.round(Number(draft.montantEstimeTravaux || 0) * 0.01);
    const qrLib = global.SIDICAM_QR;
    const verifyUrl =
      draft.qrCodeToken && qrLib && typeof qrLib.buildPermisVerifyUrl === 'function'
        ? qrLib.buildPermisVerifyUrl(draft.qrCodeToken)
        : '';
    const qrSvg =
      verifyUrl && qrLib && typeof qrLib.renderQrSvgString === 'function'
        ? qrLib.renderQrSvgString(verifyUrl, { size: 152, level: 'H', showLogo: true })
        : '';

    return html`
      <div className="space-y-5">
        <!-- Barre d'actions Permis -->
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-lg border border-[#042e38]/15 p-4 shadow-sm">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick=${() => setMode('list')}
              className=${`px-3.5 py-2 rounded text-xs sm:text-sm font-semibold transition ${
                mode === 'list' ? 'bg-[#042e38] text-white' : 'bg-[#f5f7f8] text-[#042e38] hover:bg-[#3d879b]/15'
              }`}
            >
              📋 Dossiers (${dossiers.length})
            </button>
            <button
              type="button"
              onClick=${() => setMode('sig')}
              className=${`px-3.5 py-2 rounded text-xs sm:text-sm font-semibold transition ${
                mode === 'sig' ? 'bg-[#042e38] text-white' : 'bg-[#f5f7f8] text-[#042e38] hover:bg-[#3d879b]/15'
              }`}
            >
              🗺️ Vue SIG (Carte)
            </button>
            <button
              type="button"
              onClick=${() => setMode('bank')}
              className=${`px-3.5 py-2 rounded text-xs sm:text-sm font-semibold transition ${
                mode === 'bank' ? 'bg-[#042e38] text-white' : 'bg-[#f5f7f8] text-[#042e38] hover:bg-[#3d879b]/15'
              }`}
            >
              🏦 Comptes & Frais Mairie (${mairieAccounts.length})
            </button>
          </div>

          <button
            type="button"
            onClick=${handleNewDossier}
            className="px-4 py-2 rounded bg-[#3d879b] text-white text-xs sm:text-sm font-semibold hover:bg-[#042e38] transition"
          >
            + Nouveau dossier Permis
          </button>
        </div>

        ${error &&
        html`<div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-800">${error}</div>`}

        ${mode === 'sig' &&
        html`<${PermisSigMap} dossiers=${dossiers} onSelectDossier=${handleEditDossier} />`}

        ${mode === 'bank' &&
        html`
          <div className="bg-white rounded-lg border border-[#042e38]/15 p-5 shadow-sm space-y-4">
            <h3 className="font-display text-lg text-[#042e38] uppercase">
              Comptes Bancaires Officiels des Mairies & Barème des Frais
            </h3>
            <p className="text-xs text-[#6e695e]">
              Les sommes payées par les demandeurs via le canal sécurisé (1 % + timbres + visite technique) sont orientées vers le compte bancaire appartenant à la Mairie sélectionnée.
            </p>
            ${saveMsg &&
            html`<div className="p-3 rounded bg-[#3d879b]/15 border border-[#3d879b]/35 text-xs font-semibold text-[#042e38]">${saveMsg}</div>`}

            <div className="flex flex-wrap gap-2">
              ${mairieAccounts.map(
                (acc) => html`
                  <button
                    type="button"
                    onClick=${() => setBankDraft(acc)}
                    className=${`px-3 py-1.5 rounded text-xs font-semibold border ${
                      bankDraft.mairieNom === acc.mairieNom
                        ? 'bg-[#042e38] text-white border-[#042e38]'
                        : 'bg-[#f5f7f8] text-[#042e38] border-[#042e38]/20'
                    }`}
                  >
                    ${acc.mairieNom}
                  </button>
                `
              )}
            </div>

            <form onSubmit=${handleSaveMairieAccount} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Nom de la Mairie</label>
                <input
                  type="text"
                  required
                  value=${bankDraft.mairieNom}
                  onInput=${(e) => setBankDraft({ ...bankDraft, mairieNom: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Banque / Trésor</label>
                <input
                  type="text"
                  required
                  value=${bankDraft.banqueNom}
                  onInput=${(e) => setBankDraft({ ...bankDraft, banqueNom: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Intitulé du compte Mairie</label>
                <input
                  type="text"
                  required
                  value=${bankDraft.intituleCompte}
                  onInput=${(e) => setBankDraft({ ...bankDraft, intituleCompte: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">RIB / IBAN appartenant à la Mairie</label>
                <input
                  type="text"
                  required
                  value=${bankDraft.ribIban}
                  onInput=${(e) => setBankDraft({ ...bankDraft, ribIban: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Timbres & formulaires (FCFA)</label>
                <input
                  type="number"
                  min="0"
                  value=${bankDraft.fraisTimbreFcfa}
                  onInput=${(e) => setBankDraft({ ...bankDraft, fraisTimbreFcfa: Number(e.target.value || 0) })}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Visite & étude (Implanter / Bâtir FCFA)</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    value=${bankDraft.fraisVisiteImplanterFcfa}
                    onInput=${(e) => setBankDraft({ ...bankDraft, fraisVisiteImplanterFcfa: Number(e.target.value || 0) })}
                    className="w-1/2 px-2 py-2 rounded border border-[#042e38]/25 text-xs"
                    title="Permis d'implanter"
                  />
                  <input
                    type="number"
                    min="0"
                    value=${bankDraft.fraisVisiteBatirFcfa}
                    onInput=${(e) => setBankDraft({ ...bankDraft, fraisVisiteBatirFcfa: Number(e.target.value || 0) })}
                    className="w-1/2 px-2 py-2 rounded border border-[#042e38]/25 text-xs"
                    title="Permis de bâtir"
                  />
                </div>
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                <button type="submit" className="px-4 py-2 rounded bg-[#042e38] text-white text-xs font-bold hover:bg-[#3d879b]">
                  Enregistrer le compte bancaire Mairie
                </button>
              </div>
            </form>
          </div>
        `}

        ${mode === 'list' &&
        html`
          <div className="bg-white rounded-lg border border-[#042e38]/15 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg text-[#042e38] uppercase">
                Dossiers Permis d’implanter & Permis de bâtir
              </h3>
              <div className="flex gap-2">
                ${[
                  ['all', 'Tous'],
                  ['implanter', "Permis d'implanter"],
                  ['batir', 'Permis de bâtir'],
                ].map(
                  ([key, label]) => html`
                    <button
                      type="button"
                      onClick=${() => setTypeFilter(key)}
                      className=${`px-3 py-1.5 rounded text-xs font-semibold ${
                        typeFilter === key ? 'bg-[#3d879b] text-white' : 'bg-[#f5f7f8] text-[#042e38]'
                      }`}
                    >
                      ${label}
                    </button>
                  `
                )}
              </div>
            </div>

            ${loading
              ? html`<div className="text-sm text-[#6e695e] py-4">Chargement des dossiers…</div>`
              : filtered.length === 0
                ? html`<div className="text-sm text-[#6e695e] py-6 text-center">
                    Aucun dossier enregistré pour le moment. Cliquez sur « + Nouveau dossier Permis ».
                  </div>`
                : html`
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="border-b border-[#042e38]/15 text-[#6e695e] uppercase text-[11px]">
                          <tr>
                            <th className="py-2 pr-3">N° Dossier</th>
                            <th className="py-2 pr-3">Type</th>
                            <th className="py-2 pr-3">Mairie / Demandeur</th>
                            <th className="py-2 pr-3">Pièces</th>
                            <th className="py-2 pr-3">Taxe 1 %</th>
                            <th className="py-2 pr-3">Statut</th>
                            <th className="py-2 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#042e38]/10">
                          ${filtered.map((d) => {
                            const meta = STATUS_META[d.statut] || STATUS_META.brouillon;
                            return html`
                              <tr key=${d.id} className="hover:bg-[#f5f7f8]/70">
                                <td className="py-2.5 pr-3 font-mono font-bold text-[#042e38]">
                                  ${d.numeroDossier}
                                </td>
                                <td className="py-2.5 pr-3">
                                  <span className="px-2 py-0.5 rounded bg-[#042e38]/8 text-[#042e38] font-semibold text-xs">
                                    ${d.typePermis === 'batir' ? 'Permis de bâtir' : "Permis d'implanter"}
                                  </span>
                                </td>
                                <td className="py-2.5 pr-3">
                                  <div className="font-semibold text-[#042e38]">${d.mairieCible}</div>
                                  <div className="text-xs text-[#6e695e]">${d.demandeurNom || '—'}</div>
                                </td>
                                <td className="py-2.5 pr-3 font-semibold text-[#3d879b]">
                                  ${d.piecesProgress ? `${d.piecesProgress.provided} / ${d.piecesProgress.total}` : '0 / 6'}
                                </td>
                                <td className="py-2.5 pr-3 font-semibold text-[#042e38]">
                                  <div>${formatMoneyDual(d.totalAPayerMairie || d.taxeEstimee1Pct)}</div>
                                  <div className="text-[11px] text-[#3d879b]">
                                    ${d.paiementMairieStatut === 'paye'
                                      ? '✓ Payé Mairie'
                                      : d.paiementMairieStatut === 'en_attente'
                                        ? '⏳ Virement en attente'
                                        : `dont 1 % : ${formatMoneyDual(d.taxeEstimee1Pct)}`}
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3">
                                  <span className=${`px-2 py-0.5 rounded text-xs font-semibold ${meta.bg} ${meta.text}`}>
                                    ${meta.label}
                                  </span>
                                </td>
                                <td className="py-2.5 text-right space-x-2">
                                  ${d.paiementMairieStatut === 'en_attente' &&
                                  d.latestMairiePayment &&
                                  html`
                                    <button
                                      type="button"
                                      onClick=${() => handleConfirmMairiePayment(d.latestMairiePayment.id)}
                                      className="px-2.5 py-1 rounded bg-[#3d879b] text-white text-xs font-semibold hover:bg-[#042e38]"
                                    >
                                      ✓ Confirmer Mairie
                                    </button>
                                  `}
                                  <button
                                    type="button"
                                    onClick=${() => handleEditDossier(d)}
                                    className="px-2.5 py-1 rounded bg-[#042e38] text-white text-xs font-semibold hover:bg-[#3d879b]"
                                  >
                                    Ouvrir
                                  </button>
                                  ${currentUser &&
                                  currentUser.role === 'admin' &&
                                  html`
                                    <button
                                      type="button"
                                      onClick=${() => handleDeleteDossier(d.id)}
                                      className="px-2 py-1 rounded border border-red-200 text-red-700 text-xs hover:bg-red-50"
                                    >
                                      Suppr.
                                    </button>
                                  `}
                                </td>
                              </tr>
                            `;
                          })}
                        </tbody>
                      </table>
                    </div>
                  `}
          </div>
        `}

        ${mode === 'form' &&
        html`
          <form onSubmit=${handleSaveDossier} className="bg-white rounded-lg border border-[#042e38]/15 p-5 shadow-sm space-y-5">
            <!-- Sélecteur adaptatif en haut du dossier -->
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#042e38]/12 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick=${() => handleTypeSwitch('implanter')}
                  className=${`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold border transition ${
                    draft.typePermis === 'implanter'
                      ? 'bg-[#042e38] text-white border-[#042e38]'
                      : 'bg-white text-[#042e38] border-[#042e38]/25'
                  }`}
                >
                  Permis d’implanter (6 pièces · 15 j)
                </button>
                <button
                  type="button"
                  onClick=${() => handleTypeSwitch('batir')}
                  className=${`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold border transition ${
                    draft.typePermis === 'batir'
                      ? 'bg-[#3d879b] text-white border-[#3d879b]'
                      : 'bg-white text-[#042e38] border-[#042e38]/25'
                  }`}
                >
                  Permis de bâtir / construire
                </button>
              </div>

              <button
                type="button"
                onClick=${() => setMode('list')}
                className="text-xs font-semibold text-[#6e695e] hover:text-[#042e38]"
              >
                ← Retour à la liste
              </button>
            </div>

            ${saveMsg &&
            html`<div className="p-3 rounded bg-[#3d879b]/15 border border-[#3d879b]/35 text-xs font-semibold text-[#042e38]">
              ${saveMsg}
            </div>`}

            <!-- Liaison fiche SIDI-CAM + pré-remplissage -->
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end bg-[#f5f7f8] p-3.5 rounded-lg border border-[#042e38]/10">
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Fiche SIDI-CAM liée (optionnel)</label>
                <select
                  value=${draft.projetId}
                  onChange=${(e) => setDraft({ ...draft, projetId: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs bg-white"
                >
                  <option value="">— Dossier autonome —</option>
                  ${(projects || []).map(
                    (p) => html`<option key=${p.id} value=${p.id}>${p.id} — ${p.name}</option>`
                  )}
                </select>
              </div>
              <div>
                <button
                  type="button"
                  disabled=${!draft.projetId}
                  onClick=${handlePrefillFromProject}
                  className="px-3.5 py-2 rounded bg-[#3d879b] text-white text-xs font-semibold disabled:opacity-45 hover:bg-[#042e38] transition"
                >
                  ⚡ Pré-remplir depuis la fiche SIDI-CAM
                </button>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Statut du dossier</label>
                <select
                  value=${draft.statut}
                  onChange=${(e) => setDraft({ ...draft, statut: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs bg-white font-semibold"
                >
                  <option value="brouillon">Brouillon</option>
                  <option value="a_completer">À compléter (Incomplet)</option>
                  <option value="depose">Déposé en mairie (Complet)</option>
                  <option value="en_instruction">En instruction</option>
                  <option value="valide">Validé</option>
                  <option value="rejete">Rejeté</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Délai de complétude (Admin)</label>
                <div className="flex gap-1.5">
                  <select
                    value=${draft.delaiCompletudeJours}
                    disabled=${currentUser && currentUser.role !== 'admin'}
                    onChange=${(e) => {
                      const days = Number(e.target.value || 14);
                      const base = new Date().toISOString().slice(0, 10);
                      setDraft({
                        ...draft,
                        delaiCompletudeJours: days,
                        dateLimiteCompletude: addDays(base, days),
                      });
                    }}
                    className="w-28 px-2 py-2 rounded border border-[#042e38]/25 text-xs bg-white font-semibold"
                  >
                    <option value=${7}>7 jours</option>
                    <option value=${14}>14 jours</option>
                    <option value=${30}>30 jours</option>
                  </select>
                  <input
                    type="date"
                    value=${draft.dateLimiteCompletude}
                    disabled=${currentUser && currentUser.role !== 'admin'}
                    onChange=${(e) => setDraft({ ...draft, dateLimiteCompletude: e.target.value })}
                    className="flex-1 px-2 py-2 rounded border border-[#042e38]/25 text-xs bg-white"
                  />
                </div>
              </div>
            </div>

            <!-- Champs administratifs & financiers -->
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Numéro de dossier</label>
                <input
                  type="text"
                  value=${draft.numeroDossier}
                  onInput=${(e) => setDraft({ ...draft, numeroDossier: e.target.value })}
                  placeholder="Auto (ex. MD-IMP-2026-XXXX)"
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Mairie cible</label>
                <input
                  type="text"
                  value=${draft.mairieCible}
                  onInput=${(e) => setDraft({ ...draft, mairieCible: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Nom du demandeur</label>
                <input
                  type="text"
                  required
                  value=${draft.demandeurNom}
                  onInput=${(e) => setDraft({ ...draft, demandeurNom: e.target.value })}
                  placeholder="Nom complet / Maître d'ouvrage"
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Contact demandeur</label>
                <input
                  type="text"
                  value=${draft.demandeurContact}
                  onInput=${(e) => setDraft({ ...draft, demandeurContact: e.target.value })}
                  placeholder="+237 6XX XX XX XX"
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Date de dépôt</label>
                <input
                  type="date"
                  value=${draft.dateDepot}
                  onChange=${(e) => {
                    const nextDepot = e.target.value;
                    const days = draft.typePermis === 'implanter' ? 15 : 45;
                    setDraft({
                      ...draft,
                      dateDepot: nextDepot,
                      dateEcheanceInstruction: nextDepot ? addDays(nextDepot, days) : '',
                    });
                  }}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">
                  Échéance instruction (${draft.typePermis === 'implanter' ? 'dépôt + 15 j' : 'dépôt + 45 j'})
                </label>
                <input
                  type="date"
                  value=${draft.dateEcheanceInstruction}
                  onChange=${(e) => setDraft({ ...draft, dateEcheanceInstruction: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Montant estimé des travaux (FCFA)</label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value=${draft.montantEstimeTravaux}
                  onInput=${(e) => setDraft({ ...draft, montantEstimeTravaux: Number(e.target.value || 0) })}
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs font-semibold"
                />
                <div className="mt-1 text-[11px] font-bold text-[#3d879b]">
                  Taxe estimative (1 %) : ${formatMoneyDual(taxe1Pct)}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Latitude GPS (SIG optionnel)</label>
                <input
                  type="text"
                  value=${draft.lat}
                  onInput=${(e) => setDraft({ ...draft, lat: e.target.value })}
                  placeholder="Ex : 3.8842"
                  className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#042e38] mb-1">Longitude GPS (SIG optionnel)</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value=${draft.lng}
                    onInput=${(e) => setDraft({ ...draft, lng: e.target.value })}
                    placeholder="Ex : 11.5390"
                    className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-xs"
                  />
                  <button
                    type="button"
                    title="Position Yaoundé 5"
                    onClick=${() => setDraft({ ...draft, lat: '3.8842', lng: '11.5390' })}
                    className="px-2 py-1 rounded border border-[#042e38]/25 text-[11px] text-[#042e38] hover:bg-[#f5f7f8]"
                  >
                    Ydé 5
                  </button>
                </div>
              </div>
            </div>

            <!-- Check-list dynamique + Barre de progression -->
            <div className="border border-[#042e38]/15 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm text-[#042e38]">
                  Check-list réglementaire (${draft.typePermis === 'batir' ? 'Permis de bâtir' : "Permis d'implanter"})
                </div>
                <div className="text-xs font-bold text-[#3d879b]">
                  ${providedCount} / ${draft.pieces.length} pièces fournies (${progressPct} %)
                </div>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#042e38]/10 overflow-hidden">
                <div
                  className="h-full bg-[#3d879b] transition-all duration-300"
                  style=${{ width: `${progressPct}%` }}
                ></div>
              </div>

              <div className="divide-y divide-[#042e38]/10">
                ${draft.pieces.map((pc, idx) => html`
                  <div key=${pc.key} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex-1 min-w-[220px]">
                      <div className="text-xs font-semibold text-[#042e38]">
                        ${idx + 1}. ${pc.label}
                      </div>
                      <div className="text-[11px] text-[#6e695e]">
                        ${pc.copies}
                        ${pc.fileUrl
                          ? html` · <a href=${pc.fileUrl} target="_blank" rel="noopener" className="text-[#3d879b] underline font-semibold">
                              📎 ${pc.fileName || 'Voir le fichier'}
                            </a>`
                          : pc.fileName
                            ? html` · <span className="text-[#3d879b] font-semibold">📎 ${pc.fileName}</span>`
                            : pc.status !== 'manquant'
                              ? html` · <span className="text-[#3d879b] font-semibold">
                                  📎 ${pc.label} (déclaré ${pc.status === 'valide' ? 'validé' : 'fourni'})
                                </span>`
                              : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value=${pc.status}
                        onChange=${(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            pieces: prev.pieces.map((item) =>
                              item.key === pc.key ? { ...item, status: e.target.value } : item
                            ),
                          }))}
                        className="px-2.5 py-1 rounded border border-[#042e38]/25 text-xs bg-white font-semibold"
                      >
                        <option value="manquant">Manquant</option>
                        <option value="fourni">Fourni</option>
                        <option value="valide">Validé</option>
                      </select>

                      <label className="cursor-pointer px-2.5 py-1 rounded bg-[#f5f7f8] border border-[#042e38]/20 text-[11px] font-semibold text-[#042e38] hover:border-[#3d879b]">
                        ${uploadingKey === pc.key ? 'Envoi…' : '📤 Joindre PDF/IMG'}
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          className="hidden"
                          onChange=${(e) => {
                            const f = e.target.files && e.target.files[0];
                            e.target.value = '';
                            if (f) handleUploadPiece(pc.key, f);
                          }}
                        />
                      </label>

                      ${(pc.fileUrl || pc.fileName || pc.status !== 'manquant') &&
                      html`
                        <button
                          type="button"
                          title="Annuler la pièce téléversée et réinitialiser"
                          onClick=${() => handleClearPieceFile(pc.key)}
                          className="px-2 py-1 rounded border border-red-200 bg-red-50 text-red-700 text-[11px] font-semibold hover:bg-red-100 transition"
                        >
                          ✕ Annuler
                        </button>
                      `}
                    </div>
                  </div>
                `)}
              </div>
            </div>

            <!-- Aperçu QR Code Master Design & Enregistrement -->
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              ${qrSvg
                ? html`
                    <div className="flex items-center gap-3 bg-[#f5f7f8] p-3 rounded-lg border border-[#042e38]/12">
                      <div dangerouslySetInnerHTML=${{ __html: qrSvg }}></div>
                      <div className="space-y-1.5 text-xs">
                        <div className="font-mono font-bold text-[#042e38]">${draft.qrCodeToken}</div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick=${() =>
                              qrLib.downloadQrPng(verifyUrl, `${draft.numeroDossier || draft.qrCodeToken}-QR.png`, {
                                size: 512,
                              })}
                            className="px-2.5 py-1 rounded bg-[#042e38] text-white font-semibold hover:bg-[#3d879b]"
                          >
                            ⬇ Télécharger QR (PNG)
                          </button>
                          <a
                            href=${verifyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded border border-[#3d879b] text-[#3d879b] font-semibold"
                          >
                            Page vérification ↗
                          </a>
                        </div>
                      </div>
                    </div>
                  `
                : html`<div className="text-xs text-[#6e695e]">
                    Le QR Code officiel (niveau H + logo Master Design) sera généré à l’enregistrement.
                  </div>`}

              <button
                type="submit"
                disabled=${saving}
                className="px-5 py-2.5 rounded bg-[#042e38] text-white text-sm font-bold hover:bg-[#3d879b] transition disabled:opacity-50"
              >
                ${saving ? 'Enregistrement…' : draft.id ? 'Mettre à jour le dossier' : 'Créer le dossier Permis'}
              </button>
            </div>
          </form>
        `}
      </div>
    `;
  }

  global.SIDICAM_ADMIN = global.SIDICAM_ADMIN || {};
  global.SIDICAM_ADMIN.PermisView = PermisView;
})(window);
