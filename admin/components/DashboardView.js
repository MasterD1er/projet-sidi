/**
 * SIDI-CAM Back-Office — Vue 1 : Tableau de bord (KPIs & Dernières commandes FlexPlan)
 */
(function (global) {
  'use strict';

  const { useState } = global.React;
  const { html, DualPrice, MODULE_NAMES, GAMME_LABELS } = global.SIDICAM_ADMIN;

  function statusBadgeClass(status) {
    if (status === 'Livré') return 'bg-[#3d879b]/15 text-[#042e38] border-[#3d879b]/40';
    if (status === 'En modification') return 'bg-[#6e695e]/15 text-[#333334] border-[#6e695e]/40';
    if (status === 'En attente de paiement') return 'bg-[#939598]/20 text-[#333334] border-[#939598]/50';
    if (status === 'Annulé') return 'bg-[#333334]/10 text-[#6e695e] border-[#6e695e]/30';
    return 'bg-[#042e38] text-white border-[#042e38]';
  }

  function DashboardView({
    projects,
    orders,
    promoCalendar,
    promotions,
    activePromotions,
    onCreatePromotion,
    onDeactivatePromotion,
    onDeactivateAllPromotions,
    onSavePromoEvent,
    onDeletePromoEvent,
    onNavigate,
    onInspectOrder,
    onNewProject,
    onManageValidators,
    currentUser,
  }) {
    const isAdmin = !currentUser || currentUser.role === 'admin';
    const [aiCommand, setAiCommand] = useState('');
    const [aiBusy, setAiBusy] = useState(false);
    const [aiError, setAiError] = useState('');
    const [promoPreview, setPromoPreview] = useState(null);
    const [showCalendarModal, setShowCalendarModal] = useState(false);
    const [newEvent, setNewEvent] = useState({
      name: '',
      category: 'local',
      startMonth: 1,
      startDay: 1,
      endMonth: 1,
      endDay: 5,
      suggestedCode: '',
      suggestedDiscount: 15,
      targetGamme: 'all',
      description: '',
    });

    const calendarEvents = Array.isArray(promoCalendar) ? promoCalendar : [];
    const urgentAlerts = calendarEvents.filter(
      (ev) => ev.alertStatus === 'active_now' || ev.alertStatus === 'prepare'
    );
    const activePromoList = Array.isArray(activePromotions) ? activePromotions : [];

    async function handleAnalyzePromoCommand(cmdOverride) {
      const text = (cmdOverride !== undefined ? cmdOverride : aiCommand).trim();
      if (!text) return;
      if (cmdOverride !== undefined) setAiCommand(cmdOverride);
      setAiError('');
      setAiBusy(true);
      try {
        const res = await fetch('/api/ai/promo-command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command: text }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.preview) {
          throw new Error(data.error || 'Analyse impossible.');
        }
        setPromoPreview(data.preview);
      } catch (err) {
        setAiError(err.message || 'Erreur lors de l’analyse.');
      } finally {
        setAiBusy(false);
      }
    }

    async function handleConfirmPromoPreview() {
      if (!promoPreview) return;
      setAiBusy(true);
      setAiError('');
      try {
        if (promoPreview.action === 'deactivate') {
          await onDeactivateAllPromotions();
        } else {
          await onCreatePromotion({
            nom_evenement: promoPreview.nom_evenement,
            code_promo: promoPreview.code_promo,
            pourcentage_remise: promoPreview.pourcentage_remise,
            gamme_cible: promoPreview.gamme_cible,
            date_debut: promoPreview.date_debut,
            date_fin: promoPreview.date_fin,
          });
        }
        setPromoPreview(null);
        setAiCommand('');
      } catch (err) {
        setAiError(err.message || 'Échec de l’opération.');
      } finally {
        setAiBusy(false);
      }
    }

    function handlePrepareFromEvent(ev) {
      const gammeText =
        ev.targetGamme && ev.targetGamme !== 'all'
          ? ` uniquement sur la gamme ${GAMME_LABELS[ev.targetGamme] || ev.targetGamme}`
          : '';
      const preview = {
        action: 'apply',
        nom_evenement: ev.name,
        code_promo: ev.suggestedCode || `PROMO${ev.suggestedDiscount}`,
        pourcentage_remise: ev.suggestedDiscount || 15,
        gamme_cible: ev.targetGamme || 'all',
        date_debut: ev.nextStartIso,
        date_fin: ev.nextEndIso,
        affectedCount: projects.filter((p) => {
          if (p.status !== 'publie') return false;
          if (!ev.targetGamme || ev.targetGamme === 'all') return true;
          return p.gamme === ev.targetGamme;
        }).length,
        summary: `Appliquer -${ev.suggestedDiscount || 15} %${gammeText} pour « ${ev.name} » (${ev.nextStartIso} → ${ev.nextEndIso}).`,
      };
      setPromoPreview(preview);
      setAiCommand(`Applique -${ev.suggestedDiscount || 15} %${gammeText} pour ${ev.name}`);
    }

    async function handleAddCalendarEvent(e) {
      e.preventDefault();
      if (!newEvent.name.trim() || !onSavePromoEvent) return;
      await onSavePromoEvent(newEvent);
      setNewEvent({
        name: '',
        category: 'local',
        startMonth: 1,
        startDay: 1,
        endMonth: 1,
        endDay: 5,
        suggestedCode: '',
        suggestedDiscount: 15,
        targetGamme: 'all',
        description: '',
      });
    }
    const publishedCount = projects.filter((p) => p.status === 'publie').length;
    const paidOrders = orders.filter((o) => o.status !== 'En attente de paiement' && o.status !== 'Annulé');
    const totalRevenueMonth = paidOrders.reduce((acc, o) => acc + o.amount, 0);
    const flexInProgress = orders.filter((o) => o.status === 'En modification').length;
    const qrCertifiedCount = projects.filter((p) => p.onigcValidated).length;

    const kpis = [
      {
        label: 'Plans publiés',
        value: `${publishedCount} / ${projects.length}`,
        sub: `${projects.length - publishedCount} brouillon(s) en attente`,
        accent: 'border-t-[#3d879b]',
      },
      {
        label: 'Commandes du mois',
        value: html`<${DualPrice} amount=${totalRevenueMonth} />`,
        sub: `${orders.length} dossiers commandés`,
        accent: 'border-t-[#042e38]',
      },
      {
        label: `Demandes ${MODULE_NAMES.flexPlan} en cours`,
        value: String(flexInProgress),
        sub: 'Adaptations actives (48h–72h)',
        accent: 'border-t-[#6e695e]',
      },
      {
        label: `${MODULE_NAMES.municipalityVerifier} (QR)`,
        value: String(qrCertifiedCount),
        sub: `${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation}`,
        accent: 'border-t-[#3d879b]',
      },
    ];

    return html`
      <div className="space-y-6">
        <!-- Header Banner -->
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
              VUE GÉNÉRALE · PILOTAGE SIDI-CAM
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-[#042e38] uppercase mt-1">
              Tableau de bord Master Design SARL
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            ${isAdmin &&
            html`<button
              type="button"
              onClick=${() => (onManageValidators ? onManageValidators() : onNavigate('users'))}
              className="px-4 py-2 rounded bg-[#042e38] text-white text-sm font-semibold hover:bg-[#3d879b] transition"
            >
              Comptes Validateurs (${MODULE_NAMES.onigcValidation} / ${MODULE_NAMES.onacValidation})
            </button>`}
            ${isAdmin &&
            html`<button
              type="button"
              onClick=${() => onNavigate('pricing')}
              className="px-4 py-2 rounded border border-[#042e38]/25 bg-white text-[#042e38] text-sm font-semibold hover:border-[#3d879b]"
            >
              Tarifs Matériaux FCFA
            </button>`}
            <button
              type="button"
              onClick=${onNewProject}
              className="px-4 py-2 rounded bg-[#3d879b] text-white text-sm font-semibold hover:bg-[#327283]"
            >
              + Nouveau Projet
            </button>
          </div>
        </div>

        <!-- 4 KPI Cards -->
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          ${kpis.map(
            (k) => html`
              <div
                key=${k.label}
                className=${`bg-white rounded-lg border border-[#042e38]/12 border-t-4 ${k.accent} p-5 shadow-sm`}
              >
                <div className="text-xs font-semibold uppercase tracking-wide text-[#6e695e]">
                  ${k.label}
                </div>
                <div className="font-display text-2xl text-[#042e38] mt-2">${k.value}</div>
                <div className="text-xs text-[#939598] mt-1">${k.sub}</div>
              </div>
            `
          )}
        </div>

        ${isAdmin &&
        html`
          <!-- PARTIE 2 & 3 (ADMIN UNIQUEMENT) : Rappels Promotionnels + Soldes Dynamiques IA -->
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <!-- Rappels Promotionnels & Temps Forts -->
            <div className="bg-white rounded-lg border border-[#042e38]/12 border-l-4 border-l-[#3d879b] shadow-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
                    CALENDRIER COMMERCIAL · ADMIN UNIQUEMENT
                  </div>
                  <h2 className="font-display text-lg text-[#042e38] uppercase mt-0.5">
                    Rappels Promotionnels &amp; Temps Forts
                  </h2>
                </div>
                <button
                  type="button"
                  onClick=${() => setShowCalendarModal(true)}
                  className="px-3 py-1.5 rounded border border-[#042e38]/20 text-xs font-semibold text-[#042e38] hover:border-[#3d879b]"
                >
                  📅 Calendrier complet (${calendarEvents.length})
                </button>
              </div>

              ${urgentAlerts.length > 0
                ? html`
                    <div className="space-y-2.5">
                      ${urgentAlerts.map(
                        (ev) => html`
                          <div
                            key=${ev.id}
                            className="p-3.5 rounded-lg bg-[#f4f6f8] border border-[#042e38]/12 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className=${`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    ev.alertStatus === 'active_now'
                                      ? 'bg-[#3d879b] text-white'
                                      : 'bg-[#042e38] text-white'
                                  }`}
                                >
                                  ${ev.alertStatus === 'active_now'
                                    ? 'En cours'
                                    : `À préparer · J-${ev.daysUntilStart}`}
                                </span>
                                <span className="text-xs font-bold text-[#042e38]">${ev.name}</span>
                              </div>
                              <div className="text-[11px] text-[#6e695e]">
                                Code suggéré : <strong className="text-[#042e38]">${ev.suggestedCode}</strong> · Remise conseillée : <strong className="text-[#3d879b]">-${ev.suggestedDiscount} %</strong> (${ev.nextStartIso} → ${ev.nextEndIso})
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick=${() => handlePrepareFromEvent(ev)}
                              className="px-3 py-1.5 rounded bg-[#3d879b] text-white text-xs font-semibold hover:bg-[#042e38] transition shrink-0"
                            >
                              Préparer la promo
                            </button>
                          </div>
                        `
                      )}
                    </div>
                  `
                : html`
                    <div className="p-3.5 rounded-lg bg-[#f4f6f8] border border-[#042e38]/10 text-xs text-[#6e695e]">
                      Aucun temps fort dans les 14 prochains jours.
                      ${calendarEvents[0]
                        ? html` Prochain événement : <strong className="text-[#042e38]">${calendarEvents[0].name}</strong> (dans ${calendarEvents[0].daysUntilStart} j, code <strong>${calendarEvents[0].suggestedCode}</strong>).`
                        : ''}
                    </div>
                  `}
            </div>

            <!-- Soldes & Remises Dynamiques pilotés par l'IA -->
            <div className="bg-white rounded-lg border border-[#042e38]/12 border-l-4 border-l-[#042e38] shadow-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
                    PILOTAGE PRIX NON-DESTRUCTIF · IA
                  </div>
                  <h2 className="font-display text-lg text-[#042e38] uppercase mt-0.5">
                    Soldes &amp; Remises Dynamiques
                  </h2>
                </div>
                ${activePromoList.length > 0 &&
                html`<button
                  type="button"
                  onClick=${onDeactivateAllPromotions}
                  className="px-3 py-1.5 rounded border border-[#042e38] bg-[#042e38] text-white text-xs font-semibold hover:bg-[#3d879b] hover:border-[#3d879b] transition"
                >
                  Désactiver la promotion / Revenir aux prix normaux
                </button>`}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value=${aiCommand}
                  onInput=${(e) => setAiCommand(e.target.value)}
                  onKeyDown=${(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAnalyzePromoCommand();
                    }
                  }}
                  placeholder="Ex : Baisse tous les prix de 20 % pour le Black Friday du 25 au 30 novembre"
                  className="flex-1 px-3 py-2 rounded border border-[#042e38]/25 text-xs sm:text-sm focus:outline-none focus:border-[#3d879b]"
                />
                <button
                  type="button"
                  disabled=${aiBusy}
                  onClick=${() => handleAnalyzePromoCommand()}
                  className="px-4 py-2 rounded bg-[#3d879b] text-white text-xs font-semibold hover:bg-[#042e38] transition disabled:opacity-60 shrink-0"
                >
                  ${aiBusy ? 'Analyse...' : '✨ Analyser'}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick=${() =>
                    handleAnalyzePromoCommand(
                      'Baisse tous les prix de 20 % pour le Black Friday du 25 au 30 novembre'
                    )
                  }
                  className="px-2.5 py-1 rounded bg-[#f4f6f8] border border-[#042e38]/15 text-[11px] text-[#042e38] hover:border-[#3d879b]"
                >
                  -20 % Black Friday (tout)
                </button>
                <button
                  type="button"
                  onClick=${() =>
                    handleAnalyzePromoCommand(
                      'Applique -15 % uniquement sur la gamme Économique pour les Prime Days'
                    )
                  }
                  className="px-2.5 py-1 rounded bg-[#f4f6f8] border border-[#042e38]/15 text-[11px] text-[#042e38] hover:border-[#3d879b]"
                >
                  -15 % Gamme Économique (Prime Days)
                </button>
              </div>

              ${aiError &&
              html`<div className="p-2.5 rounded bg-[#042e38]/10 text-[#042e38] text-xs font-semibold">
                ${aiError}
              </div>`}

              ${promoPreview &&
              html`
                <div className="p-4 rounded-lg bg-[#042e38] text-white space-y-3">
                  <div className="font-display text-xs uppercase tracking-widest text-[#3d879b]">
                    CONFIRMATION REQUISE AVANT ACTIVATION
                  </div>
                  <div className="text-sm font-semibold">
                    ${promoPreview.action === 'deactivate'
                      ? `Voulez-vous désactiver toutes les promotions actives et rétablir les prix normaux sur ${promoPreview.affectedCount} plan(s) ?`
                      : `Voulez-vous appliquer -${promoPreview.pourcentage_remise} % sur ${promoPreview.affectedCount} plan(s) ?`}
                  </div>
                  <div className="text-xs text-white/80">${promoPreview.summary}</div>
                  ${promoPreview.action === 'apply' &&
                  html`
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-[#042e38]">
                      <input
                        type="number"
                        min="1"
                        max="80"
                        value=${promoPreview.pourcentage_remise}
                        onInput=${(e) =>
                          setPromoPreview((p) =>
                            Object.assign({}, p, { pourcentage_remise: Number(e.target.value) || 1 })
                          )
                        }
                        className="px-2 py-1 rounded bg-white font-bold"
                        title="Pourcentage %"
                      />
                      <input
                        type="text"
                        value=${promoPreview.code_promo}
                        onInput=${(e) =>
                          setPromoPreview((p) => Object.assign({}, p, { code_promo: e.target.value }))
                        }
                        className="px-2 py-1 rounded bg-white font-mono"
                        title="Code promo"
                      />
                      <input
                        type="date"
                        value=${promoPreview.date_debut}
                        onInput=${(e) =>
                          setPromoPreview((p) => Object.assign({}, p, { date_debut: e.target.value }))
                        }
                        className="px-2 py-1 rounded bg-white"
                      />
                      <input
                        type="date"
                        value=${promoPreview.date_fin}
                        onInput=${(e) =>
                          setPromoPreview((p) => Object.assign({}, p, { date_fin: e.target.value }))
                        }
                        className="px-2 py-1 rounded bg-white"
                      />
                    </div>
                  `}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick=${() => setPromoPreview(null)}
                      className="px-3 py-1.5 rounded border border-white/30 text-xs font-semibold hover:bg-white/10"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      disabled=${aiBusy}
                      onClick=${handleConfirmPromoPreview}
                      className="px-4 py-1.5 rounded bg-[#3d879b] text-white text-xs font-semibold hover:bg-[#327283]"
                    >
                      ✓ Confirmer et activer
                    </button>
                  </div>
                </div>
              `}

              ${activePromoList.length > 0 &&
              html`
                <div className="space-y-2 pt-1">
                  ${activePromoList.map(
                    (p) => html`
                      <div
                        key=${p.id}
                        className="p-3 rounded bg-[#3d879b]/10 border border-[#3d879b]/35 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="px-2 py-0.5 rounded bg-[#042e38] text-white font-bold mr-2">
                            -${p.pourcentage_remise} %
                          </span>
                          <strong className="text-[#042e38]">${p.nom_evenement}</strong>
                          <span className="text-[#6e695e] ml-2">
                            (${p.gamme_cible === 'all' ? 'Tout le catalogue' : GAMME_LABELS[p.gamme_cible] || p.gamme_cible} · ${p.date_debut} → ${p.date_fin})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick=${() => onDeactivatePromotion(p.id)}
                          className="px-2.5 py-1 rounded border border-[#042e38]/25 bg-white text-[#042e38] font-semibold hover:bg-[#042e38] hover:text-white transition"
                        >
                          Désactiver
                        </button>
                      </div>
                    `
                  )}
                </div>
              `}
            </div>
          </div>
        `}

        ${showCalendarModal &&
        isAdmin &&
        html`
          <div className="fixed inset-0 z-50 bg-[#042e38]/75 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-xl max-w-3xl w-full overflow-hidden shadow-2xl border border-[#042e38]/20 my-auto max-h-[90vh] flex flex-col">
              <div className="px-6 py-4 bg-[#042e38] text-white border-b-4 border-[#3d879b] flex items-center justify-between">
                <div>
                  <div className="font-display text-xs uppercase tracking-widest text-[#3d879b]">
                    CALENDRIER ANNUEL MASTER DESIGN
                  </div>
                  <h2 className="font-display text-xl uppercase">Temps forts globaux &amp; Cameroun</h2>
                </div>
                <button
                  type="button"
                  onClick=${() => setShowCalendarModal(false)}
                  className="text-white/80 hover:text-white text-2xl px-2"
                >
                  ×
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-4 flex-1">
                <div className="divide-y divide-[#042e38]/10 border border-[#042e38]/12 rounded-lg">
                  ${calendarEvents.map(
                    (ev) => html`
                      <div key=${ev.id} className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="px-2 py-0.5 rounded bg-[#042e38]/10 text-[#042e38] font-bold uppercase mr-2">
                            ${ev.category === 'local' ? 'Cameroun / CEMAC' : 'Global'}
                          </span>
                          <strong className="text-[#042e38]">${ev.name}</strong>
                          <span className="text-[#6e695e] ml-2">
                            (${ev.nextStartIso} → ${ev.nextEndIso} · -${ev.suggestedDiscount} % · ${ev.suggestedCode})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick=${() => {
                              handlePrepareFromEvent(ev);
                              setShowCalendarModal(false);
                            }}
                            className="px-2.5 py-1 rounded bg-[#3d879b] text-white font-semibold"
                          >
                            Préparer
                          </button>
                          <button
                            type="button"
                            onClick=${() => onDeletePromoEvent(ev.id)}
                            className="px-2 py-1 rounded border border-[#042e38]/20 text-[#6e695e] hover:text-[#042e38]"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    `
                  )}
                </div>

                <form onSubmit=${handleAddCalendarEvent} className="p-4 rounded-lg bg-[#f4f6f8] border border-[#042e38]/12 space-y-3">
                  <div className="text-xs font-bold uppercase text-[#042e38]">+ Ajouter un événement personnalisé</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <input
                      type="text"
                      required
                      placeholder="Nom de l'événement"
                      value=${newEvent.name}
                      onInput=${(e) => setNewEvent((p) => Object.assign({}, p, { name: e.target.value }))}
                      className="px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white sm:col-span-2"
                    />
                    <select
                      value=${newEvent.category}
                      onChange=${(e) => setNewEvent((p) => Object.assign({}, p, { category: e.target.value }))}
                      className="px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white"
                    >
                      <option value="local">Cameroun / CEMAC</option>
                      <option value="global">Global</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Code (ex. PROMO15)"
                      value=${newEvent.suggestedCode}
                      onInput=${(e) => setNewEvent((p) => Object.assign({}, p, { suggestedCode: e.target.value }))}
                      className="px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white"
                    />
                    <input
                      type="number"
                      min="1"
                      max="80"
                      placeholder="Remise %"
                      value=${newEvent.suggestedDiscount}
                      onInput=${(e) => setNewEvent((p) => Object.assign({}, p, { suggestedDiscount: Number(e.target.value) || 15 }))}
                      className="px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white"
                    />
                    <select
                      value=${newEvent.targetGamme}
                      onChange=${(e) => setNewEvent((p) => Object.assign({}, p, { targetGamme: e.target.value }))}
                      className="px-2.5 py-1.5 rounded border border-[#042e38]/20 bg-white"
                    >
                      <option value="all">Tout le catalogue</option>
                      <option value="economique">Économique</option>
                      <option value="standard">Standard</option>
                      <option value="luxe">Luxe</option>
                    </select>
                    <div className="flex items-center gap-1">
                      <span>Début (J/M):</span>
                      <input type="number" min="1" max="31" value=${newEvent.startDay} onInput=${(e) => setNewEvent((p) => Object.assign({}, p, { startDay: Number(e.target.value) || 1 }))} className="w-12 px-1.5 py-1 rounded border bg-white" />
                      <input type="number" min="1" max="12" value=${newEvent.startMonth} onInput=${(e) => setNewEvent((p) => Object.assign({}, p, { startMonth: Number(e.target.value) || 1 }))} className="w-12 px-1.5 py-1 rounded border bg-white" />
                    </div>
                    <div className="flex items-center gap-1">
                      <span>Fin (J/M):</span>
                      <input type="number" min="1" max="31" value=${newEvent.endDay} onInput=${(e) => setNewEvent((p) => Object.assign({}, p, { endDay: Number(e.target.value) || 1 }))} className="w-12 px-1.5 py-1 rounded border bg-white" />
                      <input type="number" min="1" max="12" value=${newEvent.endMonth} onInput=${(e) => setNewEvent((p) => Object.assign({}, p, { endMonth: Number(e.target.value) || 1 }))} className="w-12 px-1.5 py-1 rounded border bg-white" />
                    </div>
                    <button type="submit" className="px-3 py-1.5 rounded bg-[#042e38] text-white font-semibold hover:bg-[#3d879b]">
                      Ajouter au calendrier
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        `}

        <!-- Recent Orders & FlexPlan Table -->
        <div className="bg-white rounded-lg border border-[#042e38]/12 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#042e38]/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg text-[#042e38] uppercase">
                Dernières commandes & demandes FlexPlan
              </h2>
              <p className="text-xs text-[#6e695e]">
                Suivi temps réel des paiements FCFA et des adaptations sur mesure
              </p>
            </div>
            <button
              type="button"
              onClick=${() => onNavigate('orders')}
              className="text-xs font-semibold text-[#3d879b] hover:underline"
            >
              Tout voir (${orders.length}) →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#f4f6f8] text-[#6e695e] text-xs uppercase border-b border-[#042e38]/10">
                  <th className="py-3 px-4">Réf.</th>
                  <th className="py-3 px-4">Client / Ville</th>
                  <th className="py-3 px-4">Plan & FlexPlan</th>
                  <th className="py-3 px-4">Montant</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#042e38]/10">
                ${orders.map(
                  (order) => html`
                    <tr key=${order.id} className="hover:bg-[#f4f6f8]/60">
                      <td className="py-3.5 px-4 font-display text-[#042e38] whitespace-nowrap">
                        ${order.id}
                        <div className="font-sans text-[11px] text-[#939598]">${order.date}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#333334]">${order.client}</div>
                        <div className="text-xs text-[#6e695e]">${order.city} · ${order.payment}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#042e38]">${order.planName}</div>
                        <div className="text-xs text-[#3d879b]">
                          ${order.flexOptions.length > 0
                            ? `${order.flexOptions.length} option(s) FlexPlan`
                            : 'Pack standard'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-display text-[#042e38] whitespace-nowrap">
                        <${DualPrice} amount=${order.amount} />
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className=${`inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold border ${statusBadgeClass(
                            order.status
                          )}`}
                        >
                          ${order.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick=${() => onInspectOrder(order.id)}
                          className="px-3 py-1.5 rounded border border-[#042e38]/20 text-xs font-semibold text-[#042e38] hover:border-[#3d879b] hover:text-[#3d879b]"
                        >
                          Gérer
                        </button>
                      </td>
                    </tr>
                  `
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  global.SIDICAM_ADMIN.DashboardView = DashboardView;
})(window);
