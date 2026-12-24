/**
 * SIDI-CAM Back-Office — Application principale React + HTM avec Auth & RBAC SQLite
 * Master Design SARL — Yaoundé, Cameroun
 */
(function (global) {
  'use strict';

  const { useState, useEffect, useRef } = global.React;
  const {
    html,
    INITIAL_PROJECTS,
    INITIAL_ORDERS,
    INITIAL_PRICING,
    INITIAL_USERS,
    ENGINEERS_ONIGC,
    createBlankProject,
    Sidebar,
    DashboardView,
    ProjectsView,
    OrdersView,
    PricingView,
    QrRegistryView,
    UsersView,
    LoginView,
  } = global.SIDICAM_ADMIN;

  async function apiRequest(url, options) {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Erreur API (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function uploadFile(file, scope) {
    const targetScope = scope === 'deliverable' ? 'deliverable' : 'public';
    const res = await fetch(`/api/uploads?scope=${targetScope}`, {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-Filename': encodeURIComponent(file.name),
      },
      body: file,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Échec de l’upload du fichier');
    }
    return data;
  }

  global.SIDICAM_ADMIN.uploadFile = uploadFile;

  function AdminApp() {
    const [authChecking, setAuthChecking] = useState(true);
    const [currentUser, setCurrentUser] = useState(null);
    const [allowDemoLogin, setAllowDemoLogin] = useState(false);
    const [activeView, setActiveView] = useState('dashboard');
    const [mobileOpen, setMobileOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [apiConnected, setApiConnected] = useState(false);
    const [projects, setProjects] = useState(INITIAL_PROJECTS);
    const [orders, setOrders] = useState(INITIAL_ORDERS);
    const [payments, setPayments] = useState([]);
    const [pricing, setPricing] = useState(INITIAL_PRICING);
    const [pricingMatrix, setPricingMatrix] = useState(global.SIDICAM_ADMIN.DEFAULT_PRICING_MATRIX);
    const [materialsRatios, setMaterialsRatios] = useState(global.SIDICAM_ADMIN.DEFAULT_MATERIALS_RATIOS);
    const [promotions, setPromotions] = useState([]);
    const [activePromotions, setActivePromotions] = useState([]);
    const [promoCalendar, setPromoCalendar] = useState([]);
    const [users, setUsers] = useState(INITIAL_USERS);
    const [leads, setLeads] = useState([]);
    const [staffAccounts, setStaffAccounts] = useState([]);
    const [validators, setValidators] = useState(ENGINEERS_ONIGC);
    const [autoOpenStaffRole, setAutoOpenStaffRole] = useState('');
    const [municipalityChecks, setMunicipalityChecks] = useState([]);
    const [notificationLogs, setNotificationLogs] = useState([]);
    const [editingProject, setEditingProject] = useState(null);
    const [highlightedOrderId, setHighlightedOrderId] = useState(null);
    const [toast, setToast] = useState('');

    const pricingTimerRef = useRef(null);

    function notify(message) {
      setToast(message);
      global.clearTimeout(AdminApp._toastTimer);
      AdminApp._toastTimer = global.setTimeout(() => setToast(''), 3200);
    }

    async function loadFromApi(showNotice) {
      setLoading(true);
      try {
        const data = await apiRequest('/api/admin/bootstrap');
        if (data.user) {
          setCurrentUser(data.user);
          if (data.user.role === 'mairie') setActiveView('qr');
        }
        setProjects(data.projects || []);
        setOrders(data.orders || []);
        setPayments(data.payments || []);
        setPricing(data.pricing || INITIAL_PRICING);
        if (data.pricingMatrix) setPricingMatrix(data.pricingMatrix);
        if (data.materialsRatios) setMaterialsRatios(data.materialsRatios);
        setActivePromotions(data.activePromotions || []);
        setPromotions(data.promotions || []);
        setPromoCalendar(data.promoCalendar || []);
        setUsers(data.users || []);
        setLeads(data.leads || []);
        setStaffAccounts(data.staffAccounts || []);
        if (Array.isArray(data.engineers) && data.engineers.length > 0) {
          setValidators(data.engineers);
        }
        setMunicipalityChecks(data.municipalityChecks || []);
        setNotificationLogs(data.notificationLogs || []);
        setApiConnected(true);
        if (showNotice) notify('Données synchronisées avec SQLite.');
      } catch (err) {
        if (err.status === 401) {
          setCurrentUser(null);
          return;
        }
        setApiConnected(false);
        notify('Erreur API : ' + err.message);
      } finally {
        setLoading(false);
      }
    }

    useEffect(() => {
      (async () => {
        try {
          const authData = await apiRequest('/api/auth/me');
          setAllowDemoLogin(Boolean(authData.allowDemoLogin));
          if (authData.authenticated && authData.user) {
            setCurrentUser(authData.user);
            await loadFromApi(false);
          }
        } catch (_) {
          setCurrentUser(null);
        } finally {
          setAuthChecking(false);
        }
      })();
    }, []);

    async function handleLoginSuccess(user) {
      setCurrentUser(user);
      setActiveView(user && user.role === 'mairie' ? 'qr' : 'dashboard');
      await loadFromApi(false);
      notify(`Bienvenue, ${user.name}.`);
    }

    async function handleLogout() {
      try {
        await fetch('/api/auth/logout', { method: 'POST' });
      } catch (_) {}
      setCurrentUser(null);
      setEditingProject(null);
      setActiveView('dashboard');
    }

    function handleSelectView(viewId) {
      const role = currentUser && currentUser.role;
      if (role === 'mairie' && viewId !== 'qr') {
        notify('Accès Agent Mairie limité au module Vérificateur Mairie.');
        setActiveView('qr');
        return;
      }
      if (role !== 'admin' && (viewId === 'pricing' || viewId === 'users')) {
        notify('Section réservée aux administrateurs Master Design.');
        return;
      }
      setActiveView(viewId);
      if (viewId !== 'projects') setEditingProject(null);
      if (viewId !== 'orders') setHighlightedOrderId(null);
    }

    async function handleRecordMunicipalityCheck(payload) {
      const data = await apiRequest('/api/municipality/checks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (data.check) {
        setMunicipalityChecks((prev) => [data.check, ...prev]);
        const warn =
          data.auditSummary && data.auditSummary.duplicateOrderWarning
            ? ' ⚠ Alerte : commande déjà utilisée sur un autre dossier de permis !'
            : '';
        notify(`Contrôle ${data.check.id} enregistré (${data.check.verdict}).${warn}`);
      }
      return data;
    }

    async function handleNotifyOrder(orderId) {
      try {
        const data = await apiRequest(`/api/orders/${encodeURIComponent(orderId)}/notify`, {
          method: 'POST',
        });
        if (Array.isArray(data.logs) && data.logs.length > 0) {
          setNotificationLogs((prev) => [...data.logs, ...prev]);
        }
        const channels = (data.logs || []).map((l) => (l.channel === 'whatsapp' ? 'WhatsApp' : 'Email')).join(' & ');
        notify(`Notification ${channels || 'client'} déclenchée pour ${orderId}.`);
        return data;
      } catch (err) {
        notify('Erreur notification client : ' + err.message);
        return null;
      }
    }

    function handleNewProject() {
      setActiveView('projects');
      setEditingProject(createBlankProject(projects.length));
    }

    async function handleSaveProject(updatedProject) {
      try {
        const exists = projects.some((p) => p.id === updatedProject.id);
        const url = exists
          ? `/api/projects/${encodeURIComponent(updatedProject.id)}`
          : '/api/projects';
        const method = exists ? 'PUT' : 'POST';
        const data = await apiRequest(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedProject),
        });
        const saved = data.project;
        setProjects((prev) => {
          const idx = prev.findIndex((p) => p.id === saved.id);
          if (idx >= 0) {
            const next = prev.slice();
            next[idx] = saved;
            return next;
          }
          return [saved, ...prev];
        });
        setEditingProject(null);
        notify(
          `Projet ${saved.id} enregistré en base SQLite (${
            saved.status === 'publie' ? 'visible sur le catalogue public' : 'brouillon'
          }).`
        );
      } catch (err) {
        if (err.status === 401) setCurrentUser(null);
        notify('Erreur lors de l’enregistrement : ' + err.message);
      }
    }

    async function handleUpdateOrderStatus(orderId, newStatus) {
      try {
        const data = await apiRequest(`/api/orders/${encodeURIComponent(orderId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus }),
        });
        setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
        notify(`Statut de ${orderId} mis à jour : ${newStatus}.`);
      } catch (err) {
        if (err.status === 401) setCurrentUser(null);
        notify('Erreur mise à jour commande : ' + err.message);
      }
    }

    function handleInspectOrder(orderId) {
      setHighlightedOrderId(orderId);
      setActiveView('orders');
    }

    function schedulePricingSave(nextPricing) {
      clearTimeout(pricingTimerRef.current);
      pricingTimerRef.current = setTimeout(async () => {
        try {
          await apiRequest('/api/pricing', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(nextPricing),
          });
          notify('Référentiel prix enregistré & simulateur public recalibré.');
        } catch (err) {
          if (err.status === 401) setCurrentUser(null);
          notify('Erreur sauvegarde tarifs : ' + err.message);
        }
      }, 450);
    }

    function handleUpdateMaterial(matId, newPrice) {
      setPricing((prev) => {
        const next = {
          materials: prev.materials.map((m) =>
            m.id === matId ? Object.assign({}, m, { price: newPrice }) : m
          ),
          zones: prev.zones,
        };
        schedulePricingSave(next);
        return next;
      });
    }

    function handleUpdateZone(zoneId, newCoeff) {
      setPricing((prev) => {
        const next = {
          materials: prev.materials,
          zones: prev.zones.map((z) =>
            z.id === zoneId ? Object.assign({}, z, { coeff: newCoeff }) : z
          ),
        };
        schedulePricingSave(next);
        return next;
      });
    }

    async function handleResetPricing() {
      try {
        const data = await apiRequest('/api/pricing/reset', { method: 'POST' });
        setPricing(data.pricing);
        notify('Référentiel prix réinitialisé dans SQLite.');
      } catch (err) {
        notify('Erreur réinitialisation tarifs : ' + err.message);
      }
    }

    async function handleToggleUserStatus(userId) {
      try {
        const data = await apiRequest(`/api/users/${encodeURIComponent(userId)}`, {
          method: 'PATCH',
        });
        setUsers((prev) => prev.map((u) => (u.id === userId ? data.user : u)));
        notify(`Compte ${data.user.name} : ${data.user.status}.`);
      } catch (err) {
        notify('Erreur mise à jour compte : ' + err.message);
      }
    }

    async function handleUpdateLeadStatus(leadId, newStatus) {
      try {
        const data = await apiRequest(`/api/leads/${encodeURIComponent(leadId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus }),
        });
        setLeads((prev) => prev.map((l) => (l.id === leadId ? data.lead : l)));
        notify(`Demande B2B ${leadId} marquée « ${newStatus} ».`);
      } catch (err) {
        notify('Erreur mise à jour demande B2B : ' + err.message);
      }
    }

    async function handleCreateStaffAccount(payload) {
      const data = await apiRequest('/api/staff-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (data.account) {
        setStaffAccounts((prev) => [data.account, ...prev]);
        if (Array.isArray(data.engineers)) setValidators(data.engineers);
        notify(`Compte créé pour ${data.account.name} (${data.account.email}).`);
      }
      return data.account;
    }

    async function handleUpdateStaffAccount(id, payload) {
      try {
        const data = await apiRequest(`/api/staff-accounts/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (data.account) {
          setStaffAccounts((prev) => prev.map((a) => (a.id === id ? data.account : a)));
          if (currentUser && currentUser.id === id) {
            setCurrentUser(data.account);
          }
          if (Array.isArray(data.engineers)) setValidators(data.engineers);
          notify(`Compte ${data.account.name} mis à jour (${data.account.status}).`);
        }
        return data.account;
      } catch (err) {
        notify('Erreur mise à jour compte : ' + err.message);
        throw err;
      }
    }

    async function handleDeleteStaffAccount(id) {
      try {
        const target = staffAccounts.find((a) => a.id === id);
        const data = await apiRequest(`/api/staff-accounts/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        setStaffAccounts((prev) => prev.filter((a) => a.id !== id));
        if (Array.isArray(data.engineers)) setValidators(data.engineers);
        notify(`Compte ${target ? target.name : id} supprimé.`);
      } catch (err) {
        notify('Erreur suppression compte : ' + err.message);
        throw err;
      }
    }

    function handleManageValidators() {
      setActiveView('users');
      setEditingProject(null);
    }

    async function handleSavePricingMatrix(nextMatrix) {
      try {
        const data = await apiRequest('/api/pricing-matrix', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextMatrix),
        });
        if (data.pricingMatrix) setPricingMatrix(data.pricingMatrix);
        notify('Grille tarifaire IA (Gamme × Capacité) enregistrée dans SQLite.');
      } catch (err) {
        notify('Erreur grille tarifaire : ' + err.message);
      }
    }

    async function handleSaveMaterialsRatios(nextRatios) {
      try {
        const data = await apiRequest('/api/materials-ratios', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextRatios),
        });
        if (data.materialsRatios) setMaterialsRatios(data.materialsRatios);
        notify('Ratios paramétriques matériaux enregistrés dans SQLite.');
      } catch (err) {
        notify('Erreur ratios matériaux : ' + err.message);
      }
    }

    async function handleCreatePromotion(payload) {
      try {
        const data = await apiRequest('/api/promotions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (data.promotions) setPromotions(data.promotions);
        if (data.activePromotions) setActivePromotions(data.activePromotions);
        notify(`Promotion « ${data.promotion?.nom_evenement || ''} » activée (-${data.promotion?.pourcentage_remise || 0} %).`);
        return data.promotion;
      } catch (err) {
        notify('Erreur activation promo : ' + err.message);
        throw err;
      }
    }

    async function handleDeactivatePromotion(id) {
      try {
        const data = await apiRequest(`/api/promotions/${encodeURIComponent(id)}/deactivate`, {
          method: 'POST',
        });
        if (data.promotions) setPromotions(data.promotions);
        if (data.activePromotions) setActivePromotions(data.activePromotions);
        notify('Promotion désactivée — retour aux prix normaux.');
      } catch (err) {
        notify('Erreur désactivation : ' + err.message);
      }
    }

    async function handleDeactivateAllPromotions() {
      try {
        const data = await apiRequest('/api/promotions/deactivate-all', { method: 'POST' });
        if (data.promotions) setPromotions(data.promotions);
        if (data.activePromotions) setActivePromotions(data.activePromotions);
        notify('Toutes les promotions actives ont été désactivées.');
      } catch (err) {
        notify('Erreur désactivation : ' + err.message);
      }
    }

    async function handleSavePromoEvent(ev) {
      try {
        const data = await apiRequest('/api/promo-calendar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(ev),
        });
        if (data.promoCalendar) setPromoCalendar(data.promoCalendar);
        notify('Événement enregistré dans le calendrier promotionnel.');
      } catch (err) {
        notify('Erreur calendrier : ' + err.message);
        throw err;
      }
    }

    async function handleDeletePromoEvent(id) {
      try {
        const data = await apiRequest(`/api/promo-calendar/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        if (data.promoCalendar) setPromoCalendar(data.promoCalendar);
        notify('Événement supprimé du calendrier.');
      } catch (err) {
        notify('Erreur suppression : ' + err.message);
      }
    }

    if (authChecking) {
      return html`
        <div className="min-h-screen bg-[#042e38] text-white flex items-center justify-center text-sm">
          Vérification de votre session SIDI-CAM...
        </div>
      `;
    }

    if (!currentUser) {
      return html`<${LoginView} onLoginSuccess=${handleLoginSuccess} allowDemoLogin=${allowDemoLogin} />`;
    }

    const isAdmin = currentUser.role === 'admin';
    const isMairie = currentUser.role === 'mairie';
    const promoAlertsCount = isAdmin
      ? (promoCalendar || []).filter((ev) => ev.alertStatus === 'active_now' || ev.alertStatus === 'prepare').length
      : 0;
    const counts = {
      projects: projects.length,
      flexPending: orders.filter((o) => o.status === 'En modification').length,
      municipalityChecks: municipalityChecks.length,
      staffAccounts: staffAccounts.length,
    };

    return html`
      <div className="min-h-screen admin-watermark flex">
        <${Sidebar}
          activeView=${activeView}
          onSelectView=${handleSelectView}
          mobileOpen=${mobileOpen}
          onCloseMobile=${() => setMobileOpen(false)}
          counts=${counts}
          currentUser=${currentUser}
          onLogout=${handleLogout}
        />

        <div className="flex-1 lg:pl-72 flex flex-col min-w-0">
          <!-- Mobile Top Header -->
          <header className="lg:hidden sticky top-0 z-30 bg-[#042e38] text-white px-4 py-3 flex items-center justify-between border-b-2 border-[#3d879b]">
            <button
              type="button"
              onClick=${() => setMobileOpen(true)}
              className="px-2.5 py-1.5 rounded border border-white/25 text-xs font-semibold"
            >
              ☰ Menu
            </button>
            <span className="font-display text-base tracking-wider">
              SIDI-CAM <span className="text-[#3d879b]">ADMIN</span>
            </span>
            <button type="button" onClick=${handleLogout} className="text-xs text-white/80 underline">
              Quitter
            </button>
          </header>

          <!-- Live SQLite Sync & Role Bar -->
          <div className="bg-white/90 border-b border-[#042e38]/10 px-5 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#6e695e]">
              <span
                className=${`inline-block w-2 h-2 rounded-full ${
                  apiConnected ? 'bg-[#3d879b]' : 'bg-[#6e695e]'
                }`}
              ></span>
              <span>
                ${loading
                  ? 'Synchronisation SQLite...'
                  : apiConnected
                  ? 'Connecté à SQLite · Session sécurisée'
                  : 'Mode hors-ligne'}
              </span>
              <span className="text-[#042e38]/30">|</span>
              <span className="font-semibold text-[#042e38]">
                ${currentUser.name}
                ${currentUser.onigcReg ? ` (${currentUser.onigcReg})` : ''}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              ${isAdmin && promoAlertsCount > 0 &&
              html`<button
                type="button"
                onClick=${() => handleSelectView('dashboard')}
                className="px-2.5 py-1 rounded bg-[#3d879b]/15 border border-[#3d879b]/40 text-[#042e38] font-semibold hover:bg-[#3d879b] hover:text-white transition"
              >
                🔔 ${promoAlertsCount} rappel(s) promo
              </button>`}
              ${isAdmin && activePromotions.length > 0 &&
              html`<button
                type="button"
                onClick=${() => handleSelectView('dashboard')}
                className="px-2.5 py-1 rounded bg-[#042e38] text-white font-semibold hover:bg-[#3d879b] transition"
              >
                🏷️ ${activePromotions.length} solde(s) actif(s)
              </button>`}
              <button
                type="button"
                onClick=${() => loadFromApi(true)}
                className="px-2.5 py-1 rounded border border-[#042e38]/20 text-[#042e38] font-semibold hover:border-[#3d879b]"
              >
                ↻ Actualiser
              </button>
            </div>
          </div>

          <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
            ${activeView === 'dashboard' &&
            !isMairie &&
            html`<${DashboardView}
              projects=${projects}
              orders=${orders}
              currentUser=${currentUser}
              promoCalendar=${promoCalendar}
              promotions=${promotions}
              activePromotions=${activePromotions}
              onCreatePromotion=${handleCreatePromotion}
              onDeactivatePromotion=${handleDeactivatePromotion}
              onDeactivateAllPromotions=${handleDeactivateAllPromotions}
              onSavePromoEvent=${handleSavePromoEvent}
              onDeletePromoEvent=${handleDeletePromoEvent}
              onNavigate=${handleSelectView}
              onInspectOrder=${handleInspectOrder}
              onNewProject=${handleNewProject}
              onManageValidators=${handleManageValidators}
            />`}

            ${activeView === 'projects' &&
            !isMairie &&
            html`<${ProjectsView}
              projects=${projects}
              validators=${validators}
              materialsRatios=${materialsRatios}
              currentUser=${currentUser}
              editingProject=${editingProject}
              onStartEdit=${(proj) => setEditingProject(proj)}
              onCancelEdit=${() => setEditingProject(null)}
              onSaveProject=${handleSaveProject}
            />`}

            ${activeView === 'orders' &&
            !isMairie &&
            html`<${OrdersView}
              orders=${orders}
              payments=${payments}
              notificationLogs=${notificationLogs}
              onUpdateStatus=${handleUpdateOrderStatus}
              onNotifyOrder=${handleNotifyOrder}
              highlightedOrderId=${highlightedOrderId}
            />`}

            ${activeView === 'pricing' &&
            isAdmin &&
            html`<${PricingView}
              pricing=${pricing}
              pricingMatrix=${pricingMatrix}
              materialsRatios=${materialsRatios}
              onUpdateMaterial=${handleUpdateMaterial}
              onUpdateZone=${handleUpdateZone}
              onSavePricingMatrix=${handleSavePricingMatrix}
              onSaveMaterialsRatios=${handleSaveMaterialsRatios}
              onResetPricing=${handleResetPricing}
            />`}

            ${activeView === 'qr' &&
            html`<${QrRegistryView}
              projects=${projects}
              orders=${orders}
              validators=${validators}
              municipalityChecks=${municipalityChecks}
              currentUser=${currentUser}
              onRecordCheck=${handleRecordMunicipalityCheck}
            />`}

            ${activeView === 'users' &&
            isAdmin &&
            html`<${UsersView}
              users=${users}
              leads=${leads}
              staffAccounts=${staffAccounts}
              currentUser=${currentUser}
              autoOpenRole=${autoOpenStaffRole}
              onConsumeAutoOpen=${() => setAutoOpenStaffRole('')}
              onCreateStaffAccount=${handleCreateStaffAccount}
              onUpdateStaffAccount=${handleUpdateStaffAccount}
              onDeleteStaffAccount=${handleDeleteStaffAccount}
              onToggleUserStatus=${handleToggleUserStatus}
              onUpdateLeadStatus=${handleUpdateLeadStatus}
            />`}
          </main>
        </div>

        ${toast &&
        html`
          <div className="fixed bottom-5 right-5 z-50 bg-[#042e38] text-white px-4 py-3 rounded-lg shadow-xl border-l-4 border-[#3d879b] text-sm font-medium max-w-md">
            ${toast}
          </div>
        `}
      </div>
    `;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const rootEl = document.getElementById('admin-root');
    if (!rootEl) return;
    if (global.ReactDOM.createRoot) {
      global.ReactDOM.createRoot(rootEl).render(html`<${AdminApp} />`);
    } else {
      global.ReactDOM.render(html`<${AdminApp} />`, rootEl);
    }
  });
})(window);
