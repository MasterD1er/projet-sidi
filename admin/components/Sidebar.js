/**
 * SIDI-CAM Back-Office — Sidebar fixe & repliable sur mobile
 * Logo circulaire Master Design posé strictement sur #042e38
 */
(function (global) {
  'use strict';

  const { html, MODULE_NAMES, getStaffRoleMeta } = global.SIDICAM_ADMIN;

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Tableau de bord', sub: 'KPIs & Activité', roles: ['admin', 'engineer', 'onac'] },
    { id: 'projects', label: 'Catalogue des Projets', sub: 'Liste & Édition 6 onglets', roles: ['admin', 'engineer', 'onac'] },
    { id: 'orders', label: `Commandes & ${MODULE_NAMES.flexPlan}`, sub: 'Suivi & Livraisons', roles: ['admin', 'engineer', 'onac'] },
    { id: 'pricing', label: 'Référentiel Prix & Simulateur', sub: 'Matériaux FCFA / USD', roles: ['admin'] },
    { id: 'qr', label: MODULE_NAMES.municipalityVerifier, sub: 'Contrôle QR & Journal Audit', roles: ['admin', 'engineer', 'onac', 'mairie'] },
    { id: 'users', label: 'Utilisateurs & Validateurs', sub: `${MODULE_NAMES.onigcValidation} / ${MODULE_NAMES.onacValidation} · B2B`, roles: ['admin'] },
  ];

  function Sidebar({ activeView, onSelectView, mobileOpen, onCloseMobile, counts, currentUser, onLogout }) {
    const role = (currentUser && currentUser.role) || 'admin';
    const allowedNav = NAV_ITEMS.filter((item) => item.roles.includes(role));
    return html`
      <div>
        ${mobileOpen &&
        html`<div
          className="fixed inset-0 bg-[#042e38]/60 z-40 lg:hidden"
          onClick=${onCloseMobile}
        ></div>`}

        <aside
          className=${`fixed top-0 left-0 z-50 h-screen w-72 bg-[#042e38] text-white flex flex-col border-r-4 border-[#3d879b] transition-transform duration-200 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <!-- Logo Circulaire Master Design sur fond #042e38 uniquement -->
          <div className="p-5 border-b border-white/15 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-full bg-[#042e38] border-2 border-[#3d879b] flex items-center justify-center shrink-0 shadow overflow-hidden"
                title="Master Design SARL — Design your future"
              >
                <img
                  src="public/logo-master-design-3d.jpg"
                  alt="Master Design — Design your future"
                  className="w-full h-full object-cover scale-[1.13]"
                />
              </div>
              <div>
                <div className="font-display text-xl tracking-wider leading-none text-white">
                  SIDI-CAM <span className="text-[#3d879b]">${role === 'mairie' ? 'MAIRIE' : 'ADMIN'}</span>
                </div>
                <div className="text-[11px] text-white/70 mt-1">
                  ${role === 'mairie' ? (currentUser && currentUser.onigcReg) || 'Guichet Permis de Bâtir' : 'Master Design SARL · Yaoundé'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick=${onCloseMobile}
              className="lg:hidden text-white/80 hover:text-white text-xl px-2 py-1"
              aria-label="Fermer le menu"
            >
              ×
            </button>
          </div>

          <!-- Navigation -->
          <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Navigation Back-Office">
            ${allowedNav.map((item) => {
              const active = activeView === item.id;
              const badge =
                item.id === 'projects'
                  ? counts.projects
                  : item.id === 'orders'
                  ? counts.flexPending
                  : item.id === 'qr'
                  ? counts.municipalityChecks
                  : item.id === 'users' && typeof counts.staffAccounts === 'number'
                  ? counts.staffAccounts
                  : null;
              return html`
                <button
                  key=${item.id}
                  type="button"
                  onClick=${() => {
                    onSelectView(item.id);
                    onCloseMobile();
                  }}
                  className=${`w-full text-left px-3.5 py-3 rounded-md transition flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-[#3d879b] text-white shadow-sm'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-sm leading-tight">${item.label}</div>
                    <div className=${`text-[11px] mt-0.5 ${active ? 'text-white/90' : 'text-white/55'}`}>
                      ${item.sub}
                    </div>
                  </div>
                  ${badge !== null &&
                  html`<span className=${`font-display text-xs px-2 py-0.5 rounded-full ${
                    active ? 'bg-[#042e38] text-white' : 'bg-white/15 text-white'
                  }`}>
                    ${badge}
                  </span>`}
                </button>
              `;
            })}
          </nav>

          <!-- Authenticated User Profile & Footer Actions -->
          <div className="p-4 border-t border-white/15 space-y-2.5">
            ${currentUser &&
            html`
              <div className="px-3 py-2.5 rounded bg-white/10 border border-white/15">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white truncate">${currentUser.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#3d879b] text-[10px] font-bold uppercase text-white shrink-0">
                    ${getStaffRoleMeta(currentUser.role).badge}
                  </span>
                </div>
                <div className="text-[11px] text-white/65 truncate mt-0.5">${currentUser.email}</div>
              </div>
            `}
            <div className="grid grid-cols-2 gap-2">
              <a
                href="index.html"
                className="block text-center py-2 px-2 rounded border border-white/25 text-xs font-semibold text-white hover:bg-white/10 transition"
              >
                ← Site public
              </a>
              <button
                type="button"
                onClick=${onLogout}
                className="block text-center py-2 px-2 rounded bg-white/15 text-xs font-semibold text-white hover:bg-red-600/80 transition"
              >
                Déconnexion
              </button>
            </div>
            <div className="text-[11px] text-white/55 text-center">
              ${MODULE_NAMES.onigcValidation} · ${MODULE_NAMES.onacValidation} · CEMAC
            </div>
          </div>
        </aside>
      </div>
    `;
  }

  global.SIDICAM_ADMIN.Sidebar = Sidebar;
})(window);
