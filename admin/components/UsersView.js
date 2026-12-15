/**
 * SIDI-CAM Back-Office — Utilisateurs, Comptes Validateurs (ONIGC / ONAC), Abonnés Pro & Demandes B2B
 */
(function (global) {
  'use strict';

  const { useState, useEffect } = global.React;
  const { html, LEAD_STATUSES, MODULE_NAMES, enrichFcfaText } = global.SIDICAM_ADMIN;

  function UsersView({
    users,
    leads,
    staffAccounts,
    currentUser,
    autoOpenRole,
    onConsumeAutoOpen,
    onCreateStaffAccount,
    onUpdateStaffAccount,
    onDeleteStaffAccount,
    onToggleUserStatus,
    onUpdateLeadStatus,
  }) {
    const [activeSubTab, setActiveSubTab] = useState('staff');
    const [search, setSearch] = useState('');

    useEffect(() => {
      if (autoOpenRole) {
        setActiveSubTab('staff');
      }
    }, [autoOpenRole]);

    const StaffAccountsManager = global.SIDICAM_ADMIN.StaffAccountsManager;
    const safeUsers = Array.isArray(users) ? users : [];
    const safeLeads = Array.isArray(leads) ? leads : [];
    const safeStaff = Array.isArray(staffAccounts) ? staffAccounts : [];

    const visibleUsers = safeUsers.filter((u) =>
      [u.name, u.role, u.city, u.plan].join(' ').toLowerCase().includes(search.toLowerCase())
    );

    const subTabs = [
      {
        id: 'staff',
        label: `Validateurs ${MODULE_NAMES.onigcValidation} / ${MODULE_NAMES.onacValidation} & Staff`,
        count: safeStaff.length,
      },
      {
        id: 'b2b',
        label: 'Abonnés Pro & Clients B2B',
        count: safeUsers.length,
      },
      {
        id: 'leads',
        label: 'Demandes de démo B2B',
        count: safeLeads.length,
      },
    ];

    return html`
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
              GOUVERNANCE DES ACCÈS · ${MODULE_NAMES.onigcValidation.toUpperCase()} & ${MODULE_NAMES.onacValidation.toUpperCase()}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-[#042e38] uppercase mt-1">
              Utilisateurs, Validateurs & Comptes B2B
            </h1>
          </div>
        </div>

        <!-- Sub-interface Navigation Tabs -->
        <div className="flex flex-wrap gap-2 border-b border-[#042e38]/15 pb-3">
          ${subTabs.map((tab) => {
            const active = activeSubTab === tab.id;
            return html`
              <button
                key=${tab.id}
                type="button"
                onClick=${() => setActiveSubTab(tab.id)}
                className=${`px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition flex items-center gap-2 border ${
                  active
                    ? 'bg-[#042e38] text-white border-[#042e38] shadow-sm'
                    : 'bg-white text-[#333334] border-[#042e38]/15 hover:border-[#3d879b] hover:text-[#042e38]'
                }`}
              >
                <span>${tab.label}</span>
                <span
                  className=${`font-display text-xs px-2 py-0.5 rounded-full ${
                    active ? 'bg-[#3d879b] text-white' : 'bg-[#f4f6f8] text-[#042e38]'
                  }`}
                >
                  ${tab.count}
                </span>
              </button>
            `;
          })}
        </div>

        <!-- Sub-tab 1 : Staff & Validator Accounts (ONIGC / ONAC / Mairie / Admin) -->
        ${activeSubTab === 'staff' &&
        StaffAccountsManager &&
        html`<${StaffAccountsManager}
          staffAccounts=${safeStaff}
          currentUser=${currentUser}
          autoOpenRole=${autoOpenRole}
          onConsumeAutoOpen=${onConsumeAutoOpen}
          onCreateAccount=${onCreateStaffAccount}
          onUpdateAccount=${onUpdateStaffAccount}
          onDeleteAccount=${onDeleteStaffAccount}
        />`}

        <!-- Sub-tab 2 : Abonnés Pro & Utilisateurs B2B -->
        ${activeSubTab === 'b2b' &&
        html`
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#6e695e]">
                Annuaire des abonnés Pro, promoteurs, artisans et comptes clients B2B
              </div>
              <input
                type="text"
                value=${search}
                onInput=${(e) => setSearch(e.target.value)}
                placeholder="Rechercher un compte, ville ou pack..."
                className="px-3.5 py-2 rounded border border-[#042e38]/25 bg-white text-sm min-w-[260px]"
              />
            </div>

            <div className="bg-white rounded-lg border border-[#042e38]/12 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#f4f6f8] text-[#6e695e] text-xs uppercase border-b border-[#042e38]/10">
                    <th className="py-2.5 px-3">ID</th>
                    <th className="py-2.5 px-3">Nom / Structure</th>
                    <th className="py-2.5 px-3">Rôle</th>
                    <th className="py-2.5 px-3">Formule</th>
                    <th className="py-2.5 px-3">Ville</th>
                    <th className="py-2.5 px-3">Dossiers</th>
                    <th className="py-2.5 px-3">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#042e38]/10">
                  ${visibleUsers.map(
                    (u) => html`
                      <tr key=${u.id} className="hover:bg-[#f4f6f8]/60">
                        <td className="py-2.5 px-3 font-display text-[#042e38] whitespace-nowrap">${u.id}</td>
                        <td className="py-2.5 px-3 font-semibold text-[#333334]">${u.name}</td>
                        <td className="py-2.5 px-3 text-xs text-[#6e695e]">${u.role}</td>
                        <td className="py-2.5 px-3 font-medium text-[#3d879b]">${enrichFcfaText(u.plan)}</td>
                        <td className="py-2.5 px-3 text-[#6e695e]">${u.city}</td>
                        <td className="py-2.5 px-3 font-display text-[#042e38]">${u.ordersCount}</td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick=${() => onToggleUserStatus(u.id)}
                            className=${`px-2.5 py-1 rounded text-xs font-semibold border ${
                              u.status === 'Actif'
                                ? 'bg-[#3d879b]/15 text-[#042e38] border-[#3d879b]/40'
                                : 'bg-[#939598]/20 text-[#333334] border-[#939598]'
                            }`}
                          >
                            ${u.status}
                          </button>
                        </td>
                      </tr>
                    `
                  )}
                </tbody>
              </table>
            </div>
          </div>
        `}

        <!-- Sub-tab 3 : Incoming B2B Demo Requests from Front-Office -->
        ${activeSubTab === 'leads' &&
        html`
          <div className="bg-white rounded-lg border border-[#042e38]/12 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-[#042e38]/10 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg text-[#042e38] uppercase">
                  Demandes de démo Pro / B2B reçues (${safeLeads.length})
                </h2>
                <p className="text-xs text-[#6e695e]">
                  Soumissions envoyées depuis la section Offre Pro / B2B du site public
                </p>
              </div>
            </div>

            ${safeLeads.length === 0
              ? html`<div className="p-6 text-sm text-[#6e695e]">Aucune demande B2B enregistrée pour le moment.</div>`
              : html`
                  <div className="divide-y divide-[#042e38]/10">
                    ${safeLeads.map(
                      (lead) => html`
                        <div key=${lead.id} className="p-4 flex flex-wrap items-start justify-between gap-4 hover:bg-[#f4f6f8]/50">
                          <div className="space-y-1 max-w-2xl">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-xs text-[#3d879b]">${lead.id}</span>
                              <span className="px-2 py-0.5 rounded bg-[#042e38]/10 text-[#042e38] text-xs font-semibold">
                                ${lead.tier}
                              </span>
                            </div>
                            <div className="font-semibold text-[#042e38]">
                              ${lead.name}${lead.organization ? ` — ${lead.organization}` : ''}
                            </div>
                            <div className="text-xs text-[#6e695e]">
                              ${[lead.city, lead.phone, lead.email].filter(Boolean).join(' · ')}
                            </div>
                            ${lead.message &&
                            html`<p className="text-xs text-[#333334] italic bg-[#f4f6f8] px-3 py-2 rounded mt-1">
                              « ${lead.message} »
                            </p>`}
                          </div>

                          <div className="flex items-center gap-2">
                            <label className="text-xs text-[#6e695e]">Suivi :</label>
                            <select
                              value=${lead.status}
                              onChange=${(e) => onUpdateLeadStatus && onUpdateLeadStatus(lead.id, e.target.value)}
                              className="px-2.5 py-1 rounded border border-[#042e38]/25 bg-white text-xs font-semibold text-[#042e38]"
                            >
                              ${LEAD_STATUSES.map(
                                (st) => html`<option key=${st} value=${st}>${st}</option>`
                              )}
                            </select>
                          </div>
                        </div>
                      `
                    )}
                  </div>
                `}
          </div>
        `}
      </div>
    `;
  }

  global.SIDICAM_ADMIN.UsersView = UsersView;
})(window);
