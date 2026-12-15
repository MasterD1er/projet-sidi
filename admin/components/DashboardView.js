/**
 * SIDI-CAM Back-Office — Vue 1 : Tableau de bord (KPIs & Dernières commandes FlexPlan)
 */
(function (global) {
  'use strict';

  const { html, DualPrice, MODULE_NAMES } = global.SIDICAM_ADMIN;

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
    onNavigate,
    onInspectOrder,
    onNewProject,
    onManageValidators,
    currentUser,
  }) {
    const isAdmin = !currentUser || currentUser.role === 'admin';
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
