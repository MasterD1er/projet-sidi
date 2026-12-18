/**
 * SIDI-CAM Back-Office — Sous-interface de création et gestion des comptes Validateurs (ONIGC / ONAC) & Staff
 * Charte Master Design SARL : #042e38, #3d879b, #6e695e, #939598, #333334, #ffffff
 */
(function (global) {
  'use strict';

  const { useState, useEffect } = global.React;
  const {
    html,
    MODULE_NAMES,
    STAFF_ROLES,
    STAFF_STATUSES,
    getStaffRoleMeta,
  } = global.SIDICAM_ADMIN;

  function generateStrongPassword(roleId) {
    const prefix =
      roleId === 'onac'
        ? 'SidiONAC'
        : roleId === 'engineer'
        ? 'SidiONIGC'
        : roleId === 'mairie'
        ? 'SidiMairie'
        : 'SidiAdmin';
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const symbols = '!@#&*';
    let randomPart = '';
    const cryptoObj = global.crypto || global.msCrypto;
    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      const bytes = new Uint8Array(6);
      cryptoObj.getRandomValues(bytes);
      for (let i = 0; i < 5; i++) {
        randomPart += alphabet[bytes[i] % alphabet.length];
      }
      randomPart += symbols[bytes[5] % symbols.length];
    } else {
      for (let i = 0; i < 5; i++) {
        randomPart += alphabet[Math.floor(Math.random() * alphabet.length)];
      }
      randomPart += '!';
    }
    return `${prefix}-${randomPart}`;
  }

  function roleBadgeClass(roleId) {
    if (roleId === 'engineer') {
      return 'bg-[#3d879b]/15 text-[#042e38] border-[#3d879b]/45';
    }
    if (roleId === 'onac') {
      return 'bg-[#042e38]/10 text-[#042e38] border-[#042e38]/30';
    }
    if (roleId === 'mairie') {
      return 'bg-[#6e695e]/15 text-[#042e38] border-[#6e695e]/40';
    }
    return 'bg-[#042e38] text-white border-[#042e38]';
  }

  function formatDateShort(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch (_) {
      return String(iso).slice(0, 10);
    }
  }

  function StaffAccountsManager({
    staffAccounts,
    currentUser,
    autoOpenRole,
    onConsumeAutoOpen,
    onCreateAccount,
    onUpdateAccount,
    onDeleteAccount,
  }) {
    const accounts = Array.isArray(staffAccounts) ? staffAccounts : [];
    const [roleFilter, setRoleFilter] = useState('all');
    const [search, setSearch] = useState('');

    // Modal state: null | { mode: 'create' | 'edit' | 'password', account?: obj }
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({
      role: 'engineer',
      name: '',
      email: '',
      onigcReg: '',
      specialty: '',
      password: '',
      status: 'Actif',
    });
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Delete confirmation modal
    const [deletingAccount, setDeletingAccount] = useState(null);
    const [deleteBusy, setDeleteBusy] = useState(false);

    // One-time credentials recap after creation or password reset
    const [lastCredentials, setLastCredentials] = useState(null);
    const [copiedCreds, setCopiedCreds] = useState(false);

    // Current stored password viewer (read-only, admin only)
    const [currentPwd, setCurrentPwd] = useState({
      loading: false,
      available: false,
      value: '',
      revealed: false,
      copied: false,
      error: '',
    });

    function openCreateModal(defaultRole) {
      const targetRole = defaultRole && STAFF_ROLES.some((r) => r.id === defaultRole)
        ? defaultRole
        : roleFilter === 'onac'
        ? 'onac'
        : roleFilter === 'mairie'
        ? 'mairie'
        : roleFilter === 'admin'
        ? 'admin'
        : 'engineer';
      setForm({
        role: targetRole,
        name: '',
        email: '',
        onigcReg: '',
        specialty: '',
        password: generateStrongPassword(targetRole),
        status: 'Actif',
      });
      setShowPassword(true);
      setFormError('');
      setModal({ mode: 'create' });
    }

    function openEditModal(acc) {
      setForm({
        role: acc.role,
        name: acc.name || '',
        email: acc.email || '',
        onigcReg: acc.onigcReg || '',
        specialty: acc.specialty || '',
        password: '',
        status: acc.status || 'Actif',
      });
      setShowPassword(false);
      setFormError('');
      setModal({ mode: 'edit', account: acc });
    }

    async function openPasswordModal(acc) {
      setForm({
        role: acc.role,
        name: acc.name || '',
        email: acc.email || '',
        onigcReg: acc.onigcReg || '',
        specialty: acc.specialty || '',
        password: '',
        status: acc.status || 'Actif',
      });
      setShowPassword(false);
      setFormError('');
      setCurrentPwd({
        loading: true,
        available: false,
        value: '',
        revealed: false,
        copied: false,
        error: '',
      });
      setModal({ mode: 'password', account: acc });

      try {
        const res = await fetch(`/api/staff-accounts/${encodeURIComponent(acc.id)}/password`, {
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Impossible de récupérer le mot de passe.');
        }
        setCurrentPwd({
          loading: false,
          available: Boolean(data.hasStoredPassword && data.password),
          value: data.password || '',
          revealed: false,
          copied: false,
          error: '',
        });
      } catch (err) {
        setCurrentPwd({
          loading: false,
          available: false,
          value: '',
          revealed: false,
          copied: false,
          error: err.message || 'Lecture impossible.',
        });
      }
    }

    async function handleCopyCurrentPassword() {
      if (!currentPwd.value) return;
      try {
        if (global.navigator && global.navigator.clipboard) {
          await global.navigator.clipboard.writeText(currentPwd.value);
          setCurrentPwd((prev) => Object.assign({}, prev, { copied: true }));
          return;
        }
      } catch (_) {}
      const ta = document.createElement('textarea');
      ta.value = currentPwd.value;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCurrentPwd((prev) => Object.assign({}, prev, { copied: true }));
      } catch (_) {}
      document.body.removeChild(ta);
    }

    useEffect(() => {
      if (autoOpenRole) {
        openCreateModal(autoOpenRole === 'create' ? 'engineer' : autoOpenRole);
        if (typeof onConsumeAutoOpen === 'function') onConsumeAutoOpen();
      }
    }, [autoOpenRole]);

    function updateField(field, value) {
      setForm((prev) => Object.assign({}, prev, { [field]: value }));
    }

    async function handleSubmit(e) {
      e.preventDefault();
      setFormError('');
      setSubmitting(true);
      try {
        if (modal.mode === 'create') {
          const created = await onCreateAccount({
            role: form.role,
            name: form.name.trim(),
            email: form.email.trim(),
            onigcReg: form.onigcReg.trim(),
            specialty: form.specialty.trim(),
            password: form.password,
            status: form.status,
          });
          setLastCredentials({
            action: 'Compte créé',
            name: created.name,
            email: created.email,
            role: created.role,
            onigcReg: created.onigcReg,
            password: form.password,
          });
          setCopiedCreds(false);
          setModal(null);
        } else if (modal.mode === 'password') {
          const updated = await onUpdateAccount(modal.account.id, {
            password: form.password,
          });
          setLastCredentials({
            action: 'Mot de passe réinitialisé',
            name: updated.name,
            email: updated.email,
            role: updated.role,
            onigcReg: updated.onigcReg,
            password: form.password,
          });
          setCopiedCreds(false);
          setModal(null);
        } else if (modal.mode === 'edit') {
          const payload = {
            role: form.role,
            name: form.name.trim(),
            email: form.email.trim(),
            onigcReg: form.onigcReg.trim(),
            specialty: form.specialty.trim(),
            status: form.status,
          };
          if (form.password.trim()) {
            payload.password = form.password;
          }
          const updated = await onUpdateAccount(modal.account.id, payload);
          if (form.password.trim()) {
            setLastCredentials({
              action: 'Compte mis à jour (nouveau mot de passe)',
              name: updated.name,
              email: updated.email,
              role: updated.role,
              onigcReg: updated.onigcReg,
              password: form.password,
            });
            setCopiedCreds(false);
          }
          setModal(null);
        }
      } catch (err) {
        setFormError(err.message || 'Impossible d’enregistrer ce compte.');
      } finally {
        setSubmitting(false);
      }
    }

    async function handleToggleStatus(acc) {
      const nextStatus = acc.status === 'Actif' ? 'Suspendu' : 'Actif';
      try {
        await onUpdateAccount(acc.id, { status: nextStatus });
      } catch (_) {}
    }

    async function handleConfirmDelete() {
      if (!deletingAccount) return;
      setDeleteBusy(true);
      try {
        await onDeleteAccount(deletingAccount.id);
        setDeletingAccount(null);
      } catch (_) {
      } finally {
        setDeleteBusy(false);
      }
    }

    async function handleCopyCredentials() {
      if (!lastCredentials) return;
      const roleMeta = getStaffRoleMeta(lastCredentials.role);
      const loginUrl = `${global.location.origin}/admin.html`;
      const text = [
        `Accès ${MODULE_NAMES.platform} — Master Design SARL`,
        `Profil : ${roleMeta.label}`,
        `Titulaire : ${lastCredentials.name}${lastCredentials.onigcReg ? ` (${lastCredentials.onigcReg})` : ''}`,
        `Portail : ${loginUrl}`,
        `Email : ${lastCredentials.email}`,
        `Mot de passe : ${lastCredentials.password}`,
      ].join('\n');
      try {
        if (global.navigator && global.navigator.clipboard) {
          await global.navigator.clipboard.writeText(text);
          setCopiedCreds(true);
          return;
        }
      } catch (_) {}
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopiedCreds(true);
      } catch (_) {}
      document.body.removeChild(ta);
    }

    const onigcAccounts = accounts.filter((a) => a.role === 'engineer');
    const onacAccounts = accounts.filter((a) => a.role === 'onac');
    const mairieAccounts = accounts.filter((a) => a.role === 'mairie');
    const activeCount = accounts.filter((a) => a.status === 'Actif').length;

    const filtered = accounts.filter((acc) => {
      if (roleFilter !== 'all' && acc.role !== roleFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [acc.id, acc.name, acc.email, acc.onigcReg, acc.specialty, acc.role]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const selectedRoleMeta = getStaffRoleMeta(form.role);
    const isEditingSelf =
      modal && modal.account && currentUser && modal.account.id === currentUser.id;

    return html`
      <div className="space-y-5">
        <!-- KPI Summary Strip -->
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-lg border border-[#042e38]/12 border-t-4 border-t-[#3d879b] p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-[#6e695e]">
              Validateurs ${MODULE_NAMES.onigcValidation}
            </div>
            <div className="font-display text-2xl text-[#042e38] mt-1">
              ${onigcAccounts.filter((a) => a.status === 'Actif').length}
              <span className="text-sm font-sans text-[#939598] font-normal"> / ${onigcAccounts.length}</span>
            </div>
            <div className="text-[11px] text-[#6e695e] mt-0.5">Ingénieurs Génie Civil</div>
          </div>

          <div className="bg-white rounded-lg border border-[#042e38]/12 border-t-4 border-t-[#042e38] p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-[#6e695e]">
              Validateurs ${MODULE_NAMES.onacValidation}
            </div>
            <div className="font-display text-2xl text-[#042e38] mt-1">
              ${onacAccounts.filter((a) => a.status === 'Actif').length}
              <span className="text-sm font-sans text-[#939598] font-normal"> / ${onacAccounts.length}</span>
            </div>
            <div className="text-[11px] text-[#6e695e] mt-0.5">Architectes inscrits ONAC</div>
          </div>

          <div className="bg-white rounded-lg border border-[#042e38]/12 border-t-4 border-t-[#6e695e] p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-[#6e695e]">
              Agents ${MODULE_NAMES.municipalityVerifier}
            </div>
            <div className="font-display text-2xl text-[#042e38] mt-1">${mairieAccounts.length}</div>
            <div className="text-[11px] text-[#6e695e] mt-0.5">Guichets Permis de Bâtir</div>
          </div>

          <div className="bg-white rounded-lg border border-[#042e38]/12 border-t-4 border-t-[#3d879b] p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-[#6e695e]">
              Comptes Back-Office actifs
            </div>
            <div className="font-display text-2xl text-[#042e38] mt-1">
              ${activeCount}
              <span className="text-sm font-sans text-[#939598] font-normal"> / ${accounts.length}</span>
            </div>
            <div className="text-[11px] text-[#6e695e] mt-0.5">Sessions sécurisées SQLite</div>
          </div>
        </div>

        <!-- One-time Credentials Recap Banner -->
        ${lastCredentials &&
        html`
          <div className="rounded-lg bg-[#042e38] text-white p-5 border-l-4 border-[#3d879b] shadow-md">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
                  ✓ ${lastCredentials.action} · ACCÈS PRÊTS POUR PARTAGE
                </div>
                <div className="text-base font-bold">
                  ${lastCredentials.name}
                  <span className="ml-2 px-2 py-0.5 rounded bg-[#3d879b] text-[11px] font-semibold uppercase">
                    ${getStaffRoleMeta(lastCredentials.role).shortLabel}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs text-white/85 pt-1">
                  <div>
                    <span className="text-white/60">Email : </span>
                    <code className="font-mono text-white font-semibold">${lastCredentials.email}</code>
                  </div>
                  <div>
                    <span className="text-white/60">Mot de passe : </span>
                    <code className="font-mono bg-white/15 px-2 py-0.5 rounded text-white font-semibold">
                      ${lastCredentials.password}
                    </code>
                  </div>
                  ${lastCredentials.onigcReg &&
                  html`<div>
                    <span className="text-white/60">Matricule / Structure : </span>
                    <span className="font-semibold">${lastCredentials.onigcReg}</span>
                  </div>`}
                  <div>
                    <span className="text-white/60">Connexion : </span>
                    <span className="underline">${global.location.origin}/admin.html</span>
                  </div>
                </div>
                <p className="text-[11px] text-white/65 pt-1">
                  Notez ou copiez ce mot de passe maintenant : il est haché en scrypt dans SQLite et ne pourra plus être affiché après fermeture.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick=${handleCopyCredentials}
                  className="px-3.5 py-2 rounded bg-[#3d879b] text-white text-xs font-semibold hover:bg-[#327283] transition"
                >
                  ${copiedCreds ? '✓ Accès copiés !' : '📋 Copier les identifiants'}
                </button>
                <button
                  type="button"
                  onClick=${() => setLastCredentials(null)}
                  className="px-3 py-2 rounded border border-white/25 text-white/85 text-xs font-semibold hover:bg-white/10"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        `}

        <!-- Action & Filter Bar -->
        <div className="bg-white rounded-lg border border-[#042e38]/12 p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              ${[
                { id: 'all', label: `Tous (${accounts.length})` },
                { id: 'engineer', label: `${MODULE_NAMES.onigcValidation} (${onigcAccounts.length})` },
                { id: 'onac', label: `${MODULE_NAMES.onacValidation} (${onacAccounts.length})` },
                { id: 'mairie', label: `${MODULE_NAMES.municipalityVerifier} (${mairieAccounts.length})` },
                {
                  id: 'admin',
                  label: `Admins (${accounts.filter((a) => a.role === 'admin').length})`,
                },
              ].map(
                (tab) => html`
                  <button
                    key=${tab.id}
                    type="button"
                    onClick=${() => setRoleFilter(tab.id)}
                    className=${`px-3 py-1.5 rounded text-xs font-semibold border transition ${
                      roleFilter === tab.id
                        ? 'bg-[#042e38] text-white border-[#042e38]'
                        : 'bg-[#f4f6f8] text-[#333334] border-[#042e38]/15 hover:border-[#3d879b]'
                    }`}
                  >
                    ${tab.label}
                  </button>
                `
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick=${() => openCreateModal('engineer')}
                className="px-3.5 py-2 rounded bg-[#3d879b] text-white text-xs sm:text-sm font-semibold hover:bg-[#042e38] transition"
              >
                + Validateur ${MODULE_NAMES.onigcValidation}
              </button>
              <button
                type="button"
                onClick=${() => openCreateModal('onac')}
                className="px-3.5 py-2 rounded bg-[#042e38] text-white text-xs sm:text-sm font-semibold hover:bg-[#3d879b] transition"
              >
                + Validateur ${MODULE_NAMES.onacValidation}
              </button>
              <button
                type="button"
                onClick=${() => openCreateModal('mairie')}
                className="px-3 py-2 rounded border border-[#042e38]/25 bg-white text-[#042e38] text-xs sm:text-sm font-semibold hover:border-[#3d879b] transition"
              >
                + Autre rôle
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <input
              type="text"
              value=${search}
              onInput=${(e) => setSearch(e.target.value)}
              placeholder="Rechercher par nom, email, n° d’ordre ONIGC/ONAC ou spécialité..."
              className="flex-1 min-w-[240px] px-3.5 py-2 rounded border border-[#042e38]/20 text-sm bg-[#f4f6f8] focus:bg-white focus:outline-none focus:border-[#3d879b]"
            />
            <div className="text-xs text-[#6e695e]">
              Séparation des visas : un validateur <strong>${MODULE_NAMES.onigcValidation}</strong> vise la structure ; un validateur <strong>${MODULE_NAMES.onacValidation}</strong> vise l’architecture.
            </div>
          </div>
        </div>

        <!-- Staff Accounts Table -->
        <div className="bg-white rounded-lg border border-[#042e38]/12 shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#f4f6f8] text-[#6e695e] text-xs uppercase border-b border-[#042e38]/10">
                <th className="py-3 px-4">Compte & Identifiant</th>
                <th className="py-3 px-4">Rôle / Ordre</th>
                <th className="py-3 px-4">N° d’Ordre / Structure</th>
                <th className="py-3 px-4">Créé le</th>
                <th className="py-3 px-4">Statut</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#042e38]/10">
              ${filtered.length === 0
                ? html`
                    <tr>
                      <td colSpan="6" className="py-8 px-4 text-center text-sm text-[#6e695e]">
                        Aucun compte ne correspond à ce filtre. Utilisez les boutons ci-dessus pour créer un validateur ${MODULE_NAMES.onigcValidation} ou ${MODULE_NAMES.onacValidation}.
                      </td>
                    </tr>
                  `
                : filtered.map((acc) => {
                    const roleMeta = getStaffRoleMeta(acc.role);
                    const isSelf = currentUser && currentUser.id === acc.id;
                    return html`
                      <tr key=${acc.id} className="hover:bg-[#f4f6f8]/60 align-middle">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#042e38]">${acc.name}</span>
                            ${isSelf &&
                            html`<span className="px-1.5 py-0.5 rounded bg-[#3d879b]/15 text-[#042e38] text-[10px] font-bold uppercase">
                              Vous
                            </span>`}
                          </div>
                          <div className="text-xs text-[#6e695e] mt-0.5">${acc.email}</div>
                          <div className="text-[10px] font-display text-[#939598] mt-0.5">${acc.id}</div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className=${`inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold border ${roleBadgeClass(
                              acc.role
                            )}`}
                          >
                            ${roleMeta.shortLabel}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-xs font-semibold text-[#333334]">
                            ${acc.onigcReg || '—'}
                          </div>
                          ${acc.specialty &&
                          html`<div className="text-[11px] text-[#6e695e] mt-0.5">${acc.specialty}</div>`}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#6e695e] whitespace-nowrap">
                          ${formatDateShort(acc.createdAt)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            disabled=${isSelf}
                            title=${isSelf
                              ? 'Impossible de suspendre votre propre session'
                              : acc.status === 'Actif'
                              ? 'Cliquer pour suspendre ce compte'
                              : 'Cliquer pour réactiver ce compte'}
                            onClick=${() => handleToggleStatus(acc)}
                            className=${`px-2.5 py-1 rounded text-xs font-semibold border transition ${
                              acc.status === 'Actif'
                                ? 'bg-[#3d879b]/15 text-[#042e38] border-[#3d879b]/45 hover:bg-[#3d879b]/25'
                                : 'bg-[#939598]/20 text-[#333334] border-[#939598] hover:bg-[#939598]/35'
                            } ${isSelf ? 'opacity-60 cursor-not-allowed' : ''}`}
                          >
                            ${acc.status}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick=${() => openEditModal(acc)}
                              className="px-2.5 py-1 rounded border border-[#042e38]/25 bg-white text-[#042e38] text-xs font-semibold hover:border-[#3d879b]"
                            >
                              Modifier
                            </button>
                            <button
                              type="button"
                              onClick=${() => openPasswordModal(acc)}
                              className="px-2.5 py-1 rounded bg-[#f4f6f8] border border-[#042e38]/15 text-[#333334] text-xs font-semibold hover:border-[#3d879b] hover:text-[#042e38]"
                              title="Afficher ou modifier le mot de passe"
                            >
                              Mot de passe
                            </button>
                            <button
                              type="button"
                              disabled=${isSelf}
                              onClick=${() => setDeletingAccount(acc)}
                              title=${isSelf
                                ? 'Impossible de supprimer votre propre compte'
                                : 'Supprimer ce compte'}
                              className=${`px-2.5 py-1 rounded border text-xs font-semibold transition ${
                                isSelf
                                  ? 'border-[#939598]/40 text-[#939598] cursor-not-allowed'
                                  : 'border-[#6e695e]/35 text-[#6e695e] hover:bg-[#042e38] hover:text-white hover:border-[#042e38]'
                              }`}
                            >
                              Supprimer
                            </button>
                          </div>
                        </td>
                      </tr>
                    `;
                  })}
            </tbody>
          </table>
        </div>

        <!-- Create / Edit / Password Reset Modal -->
        ${modal &&
        html`
          <div className="fixed inset-0 z-50 bg-[#042e38]/70 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-xl max-w-xl w-full overflow-hidden shadow-2xl border border-[#042e38]/20 my-auto">
              <div className="px-6 py-4 bg-[#042e38] text-white border-b-4 border-[#3d879b] flex items-center justify-between gap-3">
                <div>
                  <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
                    GESTION DES ACCÈS ${MODULE_NAMES.platform}
                  </div>
                  <h2 className="font-display text-xl uppercase mt-0.5">
                    ${modal.mode === 'create'
                      ? 'Créer un compte utilisateur / validateur'
                      : modal.mode === 'password'
                      ? `Mot de passe du compte`
                      : `Modifier le compte — ${modal.account.name}`}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick=${() => setModal(null)}
                  className="text-white/80 hover:text-white text-2xl leading-none px-1"
                  aria-label="Fermer"
                >
                  ×
                </button>
              </div>

              <form onSubmit=${handleSubmit} className="p-6 space-y-4">
                ${formError &&
                html`<div className="p-3 rounded bg-[#042e38]/10 border border-[#042e38] text-[#042e38] text-xs font-semibold">
                  ${formError}
                </div>`}

                ${modal.mode === 'password'
                  ? html`
                      <div className="p-3.5 rounded bg-[#f4f6f8] border border-[#042e38]/12 text-xs space-y-1">
                        <div className="font-bold text-[#042e38] text-sm">${modal.account.name}</div>
                        <div className="text-[#6e695e]">
                          ${modal.account.email} · ${getStaffRoleMeta(modal.account.role).label}
                        </div>
                      </div>

                      <div className="p-4 rounded-lg bg-[#042e38]/5 border border-[#042e38]/15 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wide text-[#042e38]">
                            Mot de passe actuel (consultation sans modification)
                          </span>
                        </div>
                        ${currentPwd.loading
                          ? html`<div className="text-xs text-[#6e695e]">Chargement depuis le coffre-fort...</div>`
                          : currentPwd.error
                          ? html`<div className="text-xs text-[#042e38] font-semibold">${currentPwd.error}</div>`
                          : currentPwd.available
                          ? html`
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type=${currentPwd.revealed ? 'text' : 'password'}
                                  readOnly
                                  value=${currentPwd.value}
                                  aria-label="Mot de passe actuel"
                                  className="flex-1 min-w-[180px] px-3 py-2 rounded border border-[#042e38]/20 bg-white text-sm font-mono text-[#042e38]"
                                />
                                <button
                                  type="button"
                                  onClick=${() =>
                                    setCurrentPwd((prev) =>
                                      Object.assign({}, prev, { revealed: !prev.revealed })
                                    )
                                  }
                                  className="px-3 py-2 rounded border border-[#042e38]/25 bg-white text-xs font-semibold text-[#042e38] hover:border-[#3d879b]"
                                >
                                  ${currentPwd.revealed ? 'Masquer' : 'Afficher'}
                                </button>
                                <button
                                  type="button"
                                  onClick=${handleCopyCurrentPassword}
                                  className="px-3 py-2 rounded bg-[#3d879b] text-white text-xs font-semibold hover:bg-[#042e38] transition"
                                >
                                  ${currentPwd.copied ? '✓ Copié' : 'Copier'}
                                </button>
                              </div>
                            `
                          : html`
                              <div className="text-xs text-[#6e695e] leading-relaxed">
                                Ce compte a été créé avant l’activation du coffre-fort sécurisé (mot de passe uniquement haché en <code>scrypt</code>). Définissez un nouveau mot de passe ci-dessous une seule fois pour pouvoir l’afficher et le copier à tout moment par la suite.
                              </div>
                            `}
                      </div>
                    `
                  : html`
                      <!-- Visual Role Selector -->
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wide text-[#042e38] mb-2">
                          Type de compte / Rôle
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          ${STAFF_ROLES.map((roleOpt) => {
                            const selected = form.role === roleOpt.id;
                            const disabled = isEditingSelf && roleOpt.id !== 'admin';
                            return html`
                              <button
                                key=${roleOpt.id}
                                type="button"
                                disabled=${disabled}
                                onClick=${() => updateField('role', roleOpt.id)}
                                className=${`text-left p-3 rounded-lg border transition ${
                                  selected
                                    ? 'bg-[#3d879b]/12 border-[#3d879b] ring-1 ring-[#3d879b]'
                                    : 'bg-[#f4f6f8] border-[#042e38]/15 hover:border-[#3d879b]'
                                } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-[#042e38]">${roleOpt.label}</span>
                                  <span
                                    className=${`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                      selected ? 'bg-[#3d879b] text-white' : 'bg-[#042e38]/10 text-[#042e38]'
                                    }`}
                                  >
                                    ${roleOpt.badge}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#6e695e] mt-1 leading-snug">
                                  ${roleOpt.description}
                                </div>
                              </button>
                            `;
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-[#042e38] mb-1">
                            Nom complet *
                          </label>
                          <input
                            type="text"
                            required
                            value=${form.name}
                            onInput=${(e) => updateField('name', e.target.value)}
                            placeholder=${form.role === 'onac'
                              ? 'Ex : Arch. Claire Atangana'
                              : form.role === 'engineer'
                              ? 'Ex : Ing. Paul Mbarga'
                              : 'Nom & prénom'}
                            className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm focus:outline-none focus:border-[#3d879b]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#042e38] mb-1">
                            Email professionnel (identifiant) *
                          </label>
                          <input
                            type="email"
                            required
                            value=${form.email}
                            onInput=${(e) => updateField('email', e.target.value)}
                            placeholder=${form.role === 'onac'
                              ? 'ex: architecte@onac.cm'
                              : form.role === 'engineer'
                              ? 'ex: ingenieur@onigc.cm'
                              : 'ex: contact@masterdesign.cm'}
                            className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm focus:outline-none focus:border-[#3d879b]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#042e38] mb-1">
                            ${selectedRoleMeta.regLabel}
                          </label>
                          <input
                            type="text"
                            value=${form.onigcReg}
                            onInput=${(e) => updateField('onigcReg', e.target.value)}
                            placeholder=${selectedRoleMeta.regPlaceholder}
                            className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm focus:outline-none focus:border-[#3d879b]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#042e38] mb-1">
                            Spécialité / Service
                          </label>
                          <input
                            type="text"
                            value=${form.specialty}
                            onInput=${(e) => updateField('specialty', e.target.value)}
                            placeholder=${selectedRoleMeta.specialtyPlaceholder}
                            className="w-full px-3 py-2 rounded border border-[#042e38]/25 text-sm focus:outline-none focus:border-[#3d879b]"
                          />
                        </div>
                      </div>
                    `}

                <!-- Password Field (Required on create/password, optional on edit) -->
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-bold text-[#042e38]">
                      ${modal.mode === 'create'
                        ? 'Mot de passe initial (min. 8 caractères) *'
                        : modal.mode === 'password'
                        ? 'Modifier le mot de passe (optionnel, min. 8 caractères)'
                        : 'Nouveau mot de passe (optionnel)'}
                    </label>
                    <button
                      type="button"
                      onClick=${() => {
                        updateField('password', generateStrongPassword(form.role));
                        setShowPassword(true);
                      }}
                      className="text-[11px] font-semibold text-[#3d879b] hover:underline"
                    >
                      ↻ Générer un mot de passe fort
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type=${showPassword ? 'text' : 'password'}
                      required=${modal.mode === 'create'}
                      minLength=${modal.mode !== 'create' && !form.password ? undefined : 8}
                      value=${form.password}
                      onInput=${(e) => updateField('password', e.target.value)}
                      placeholder=${modal.mode === 'create'
                        ? 'Minimum 8 caractères'
                        : 'Laisser vide pour conserver le mot de passe actuel'}
                      className="flex-1 px-3 py-2 rounded border border-[#042e38]/25 text-sm font-mono focus:outline-none focus:border-[#3d879b]"
                    />
                    <button
                      type="button"
                      onClick=${() => setShowPassword((v) => !v)}
                      className="px-3 py-2 rounded border border-[#042e38]/25 bg-[#f4f6f8] text-xs font-semibold text-[#042e38] hover:border-[#3d879b]"
                    >
                      ${showPassword ? 'Masquer' : 'Afficher'}
                    </button>
                  </div>
                  ${modal.mode !== 'create' &&
                  html`<p className="text-[11px] text-[#6e695e] mt-1">
                    La modification du mot de passe déconnecte automatiquement les sessions existantes de ce compte.
                  </p>`}
                </div>

                ${modal.mode !== 'password' &&
                html`
                  <div className="flex items-center justify-between gap-4 pt-1">
                    <div className="text-xs font-bold text-[#042e38]">Statut du compte</div>
                    <div className="flex gap-2">
                      ${STAFF_STATUSES.map(
                        (st) => html`
                          <button
                            key=${st}
                            type="button"
                            disabled=${isEditingSelf && st !== 'Actif'}
                            onClick=${() => updateField('status', st)}
                            className=${`px-3 py-1.5 rounded text-xs font-semibold border transition ${
                              form.status === st
                                ? 'bg-[#042e38] text-white border-[#042e38]'
                                : 'bg-white text-[#333334] border-[#042e38]/20 hover:border-[#3d879b]'
                            } ${isEditingSelf && st !== 'Actif' ? 'opacity-50 cursor-not-allowed' : ''}`}
                          >
                            ${st}
                          </button>
                        `
                      )}
                    </div>
                  </div>
                `}

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#042e38]/12">
                  <button
                    type="button"
                    onClick=${() => setModal(null)}
                    className="px-4 py-2 rounded border border-[#042e38]/25 bg-white text-[#042e38] text-xs sm:text-sm font-semibold hover:border-[#042e38]"
                  >
                    ${modal.mode === 'password' ? 'Fermer' : 'Annuler'}
                  </button>
                  <button
                    type="submit"
                    disabled=${submitting || (modal.mode === 'password' && !form.password.trim())}
                    className="px-4 py-2 rounded bg-[#3d879b] text-white text-xs sm:text-sm font-semibold hover:bg-[#042e38] transition disabled:opacity-60"
                  >
                    ${submitting
                      ? 'Enregistrement...'
                      : modal.mode === 'create'
                      ? 'Créer le compte'
                      : modal.mode === 'password'
                      ? 'Mettre à jour le mot de passe'
                      : 'Enregistrer les modifications'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        `}

        <!-- Delete Confirmation Modal -->
        ${deletingAccount &&
        html`
          <div className="fixed inset-0 z-50 bg-[#042e38]/70 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-md w-full overflow-hidden shadow-2xl border border-[#042e38]/20">
              <div className="px-5 py-4 bg-[#042e38] text-white border-b-4 border-[#3d879b]">
                <div className="font-display text-sm uppercase tracking-wider">
                  Confirmer la suppression du compte
                </div>
              </div>
              <div className="p-5 space-y-3 text-sm text-[#333334]">
                <p>
                  Voulez-vous vraiment supprimer le compte de <strong>${deletingAccount.name}</strong> (${deletingAccount.email}) ?
                </p>
                <p className="text-xs text-[#6e695e] bg-[#f4f6f8] p-3 rounded border border-[#042e38]/10">
                  Cette action révoque immédiatement toutes ses sessions actives. Pour un blocage temporaire, vous pouvez simplement passer son statut à <strong>Suspendu</strong>.
                </p>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick=${() => setDeletingAccount(null)}
                    className="px-3.5 py-2 rounded border border-[#042e38]/25 text-xs font-semibold text-[#042e38]"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    disabled=${deleteBusy}
                    onClick=${handleConfirmDelete}
                    className="px-4 py-2 rounded bg-[#042e38] text-white text-xs font-semibold hover:bg-[#3d879b] disabled:opacity-60"
                  >
                    ${deleteBusy ? 'Suppression...' : 'Supprimer définitivement'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        `}
      </div>
    `;
  }

  global.SIDICAM_ADMIN.StaffAccountsManager = StaffAccountsManager;
})(window);
