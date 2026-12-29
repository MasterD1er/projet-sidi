/**
 * SIDI-CAM — Parcours client guidé avec menu vertical pas à pas :
 * Demande de permis d'Implanter / Bâtir jusqu'au paiement des frais à la Mairie.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'sidicam_active_permis_token_v1';
  const STEPS = [
    { id: 1, title: 'Identification & Dossier', sub: 'Commande ou jeton QR' },
    { id: 2, title: 'Type de permis & Mairie', sub: 'Implanter / Bâtir · Commune' },
    { id: 3, title: 'Pièces justificatives', sub: 'Dépôt & complétude' },
    { id: 4, title: 'Évaluation frais Mairie', sub: 'Taxe 1 % + timbres (FCFA)' },
    { id: 5, title: 'Paiement Mairie & QR', sub: 'Règlement & quittance' },
  ];

  const state = {
    currentStep: 1,
    dossier: null,
    mairies: [],
    orderIdInput: '',
    contactInput: '',
    tokenInput: '',
    notice: '',
    error: '',
    busy: false,
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDual(amount) {
    const p = global.SIDICAM_PRICING;
    if (p && typeof p.renderDualPriceHtml === 'function') {
      return p.renderDualPriceHtml(amount, { variant: 'inline' });
    }
    return `${Math.round(Number(amount) || 0)} FCFA`;
  }

  function formatDateFr(iso) {
    if (!iso) return '—';
    const parts = String(iso).slice(0, 10).split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
  }

  function isStepUnlocked(stepId) {
    if (stepId === 1) return true;
    return Boolean(state.dossier && state.dossier.qrCodeToken);
  }

  function isStepCompleted(stepId) {
    const d = state.dossier;
    if (!d) return false;
    if (stepId === 1) return true;
    if (stepId === 2) return Boolean(d.typePermis && d.mairieCible);
    if (stepId === 3) return Boolean(d.isComplete || (d.piecesProgress && d.piecesProgress.provided === d.piecesProgress.total));
    if (stepId === 4) return Boolean(d.devisUploaded || Number(d.montantEstimeTravaux || 0) > 0);
    if (stepId === 5) return d.paiementMairieStatut === 'paye';
    return false;
  }

  function computeProgressPct() {
    if (!state.dossier) return 20;
    let done = 1;
    if (isStepCompleted(2)) done++;
    if (isStepCompleted(3)) done++;
    if (isStepCompleted(4)) done++;
    if (isStepCompleted(5)) done++;
    return Math.round((done / STEPS.length) * 100);
  }

  async function loadMairies() {
    try {
      const r = await fetch('/api/public/permis/mairies', { cache: 'no-store' });
      if (r.ok) {
        const data = await r.json();
        if (Array.isArray(data.mairies)) state.mairies = data.mairies;
      }
    } catch (_) {}
  }

  async function loadDossierByToken(token, jumpToNext) {
    const clean = String(token || '').trim();
    if (!clean) return false;
    state.busy = true;
    state.error = '';
    render();
    try {
      const res = await fetch(`/api/public/permis/verify?token=${encodeURIComponent(clean)}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.dossier) {
        state.error = data.error || 'Dossier introuvable avec ce jeton.';
        return false;
      }
      state.dossier = data.dossier;
      try {
        global.localStorage.setItem(STORAGE_KEY, data.dossier.qrCodeToken);
      } catch (_) {}
      if (jumpToNext) {
        if (data.dossier.paiementMairieStatut === 'paye') state.currentStep = 5;
        else if (!isStepCompleted(3)) state.currentStep = 2;
        else if (!isStepCompleted(4)) state.currentStep = 4;
        else state.currentStep = 5;
      }
      return true;
    } catch (_) {
      state.error = 'Impossible de joindre le serveur SIDI-CAM.';
      return false;
    } finally {
      state.busy = false;
      render();
    }
  }

  async function initDossierFromOrder(orderId, contact, typePermis) {
    state.busy = true;
    state.error = '';
    state.notice = '';
    render();
    try {
      const res = await fetch('/api/public/permis/client-dossier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, contact, typePermis: typePermis || 'implanter' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.dossier) {
        state.error = data.error || 'Aucune commande trouvée avec cette référence et ce contact.';
        return;
      }
      state.dossier = data.dossier;
      try {
        global.localStorage.setItem(STORAGE_KEY, data.dossier.qrCodeToken);
      } catch (_) {}
      state.notice = `Dossier ${data.dossier.numeroDossier} chargé. Passez à l'étape suivante pour choisir votre type de permis et la mairie.`;
      state.currentStep = 2;
    } catch (_) {
      state.error = 'Erreur réseau lors de l’initialisation du dossier.';
    } finally {
      state.busy = false;
      render();
    }
  }

  function renderVerticalMenu() {
    const menuEl = document.getElementById('permisVerticalMenu');
    const fillEl = document.getElementById('permisProgressFill');
    const pctEl = document.getElementById('permisProgressPct');
    const pillEl = document.getElementById('permisDossierPill');

    const pct = computeProgressPct();
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${pct} %`;

    if (menuEl) {
      menuEl.innerHTML = STEPS.map((st) => {
        const active = state.currentStep === st.id;
        const done = isStepCompleted(st.id) && !active;
        const unlocked = isStepUnlocked(st.id);
        const icon = done ? '✓' : String(st.id);
        return `
          <li>
            <button
              type="button"
              class="permis-vstep ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}"
              data-step-nav="${st.id}"
              ${unlocked ? '' : 'disabled'}
            >
              <span class="permis-vstep-num">${icon}</span>
              <div>
                <div class="permis-vstep-label">${esc(st.title)}</div>
                <div class="permis-vstep-sub">${esc(st.sub)}</div>
              </div>
            </button>
          </li>
        `;
      }).join('');

      menuEl.querySelectorAll('[data-step-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = Number(btn.getAttribute('data-step-nav'));
          if (isStepUnlocked(target)) {
            state.currentStep = target;
            state.error = '';
            state.notice = '';
            render();
          }
        });
      });
    }

    if (pillEl) {
      const d = state.dossier;
      if (!d) {
        pillEl.innerHTML = `
          <div class="permis-dossier-pill">
            <strong>Aucun dossier actif</strong>
            <span>Identifiez votre commande à l'étape 1 pour démarrer.</span>
          </div>
        `;
      } else {
        const prog = d.piecesProgress ? `${d.piecesProgress.provided}/${d.piecesProgress.total} pièces` : '—';
        pillEl.innerHTML = `
          <div class="permis-dossier-pill">
            <div><strong>Dossier :</strong> ${esc(d.numeroDossier)}</div>
            <div><strong>Mairie :</strong> ${esc(d.mairieCible)}</div>
            <div><strong>Complétude :</strong> ${esc(prog)}</div>
            <div><strong>Frais Mairie :</strong> ${d.paiementMairieStatut === 'paye' ? 'Payé ✓' : 'À régler'}</div>
            <button type="button" id="resetActivePermisBtn" class="btn btn-outline btn-sm" style="margin-top:6px;padding:4px 8px;font-size:0.74rem;">
              Changer de dossier
            </button>
          </div>
        `;
        document.getElementById('resetActivePermisBtn')?.addEventListener('click', () => {
          state.dossier = null;
          state.currentStep = 1;
          state.error = '';
          state.notice = '';
          try {
            global.localStorage.removeItem(STORAGE_KEY);
          } catch (_) {}
          render();
        });
      }
    }
  }

  function renderStepBody() {
    const d = state.dossier;
    const step = state.currentStep;

    if (step === 1) {
      return `
        <div class="permis-stage-header">
          <div>
            <div class="permis-stage-kicker">ÉTAPE 1 SUR 5</div>
            <h2 class="permis-stage-title">Identifier votre commande ou dossier Permis</h2>
          </div>
        </div>
        <p style="font-size:0.9rem;color:#333334;margin:0 0 16px;">
          Votre dossier de permis s'appuie sur le plan architectural et les notes de calcul acquis sur <strong>SIDI-CAM</strong>. Saisissez votre référence de commande pour démarrer ou retrouver votre dossier.
        </p>

        <form id="step1OrderForm" style="display:grid;gap:12px;max-width:520px;margin-bottom:20px;">
          <div>
            <label style="display:block;font-size:0.8rem;font-weight:700;color:#042e38;margin-bottom:4px;">Référence de commande SIDI-CAM *</label>
            <input type="text" id="wizOrderId" class="filter-select" required value="${esc(state.orderIdInput)}" placeholder="Ex : CMD-2026-841" />
          </div>
          <div>
            <label style="display:block;font-size:0.8rem;font-weight:700;color:#042e38;margin-bottom:4px;">Téléphone ou email utilisé lors de la commande *</label>
            <input type="text" id="wizContact" class="filter-select" required value="${esc(state.contactInput)}" placeholder="Ex : +237 677 12 34 56 ou email" />
          </div>
          <div>
            <button type="submit" class="btn btn-primary" ${state.busy ? 'disabled' : ''}>
              ${state.busy ? 'Recherche…' : 'Démarrer / Ouvrir mon dossier Permis →'}
            </button>
          </div>
        </form>

        <div style="padding-top:16px;border-top:1px solid rgba(4,46,56,0.12);">
          <div style="font-size:0.82rem;font-weight:700;color:#042e38;margin-bottom:8px;">
            Vous avez déjà un jeton QR Permis (SIDI-PRM-...) ?
          </div>
          <form id="step1TokenForm" style="display:flex;gap:8px;flex-wrap:wrap;max-width:520px;">
            <input type="text" id="wizToken" class="filter-select" style="flex:1;min-width:210px;" value="${esc(state.tokenInput)}" placeholder="Ex : SIDI-PRM-XXXXXXXX" />
            <button type="submit" class="btn btn-outline" ${state.busy ? 'disabled' : ''}>Reprendre</button>
          </form>
        </div>
      `;
    }

    if (!d) return '';

    if (step === 2) {
      const mairiesList = state.mairies.length > 0
        ? state.mairies
        : ['Mairie de Yaoundé 5e', 'Mairie de Yaoundé 1er', 'Mairie de Douala 1er', 'Mairie de Douala 5e', 'Mairie de Kribi 1er'];
      const hasCurrentMairie = mairiesList.includes(d.mairieCible);
      const allMairies = hasCurrentMairie ? mairiesList : [d.mairieCible, ...mairiesList];
      const locked = d.paiementMairieStatut === 'paye';

      return `
        <div class="permis-stage-header">
          <div>
            <div class="permis-stage-kicker">ÉTAPE 2 SUR 5 · DOSSIER ${esc(d.numeroDossier)}</div>
            <h2 class="permis-stage-title">Choisir le type de permis &amp; la Mairie cible</h2>
          </div>
        </div>

        <div class="permis-choice-grid">
          <label class="permis-choice-card ${d.typePermis === 'implanter' ? 'is-selected' : ''}">
            <div style="display:flex;align-items:center;gap:8px;font-weight:800;color:#042e38;">
              <input type="radio" name="wizPermisType" value="implanter" ${d.typePermis === 'implanter' ? 'checked' : ''} ${locked ? 'disabled' : ''} />
              <span>Permis d'Implanter</span>
            </div>
            <div style="font-size:0.8rem;color:#6e695e;margin-top:6px;">
              Instruction rapide (délai légal 15 jours après dossier complet) pour implantation sur parcelle.
            </div>
          </label>

          <label class="permis-choice-card ${d.typePermis === 'batir' ? 'is-selected' : ''}">
            <div style="display:flex;align-items:center;gap:8px;font-weight:800;color:#042e38;">
              <input type="radio" name="wizPermisType" value="batir" ${d.typePermis === 'batir' ? 'checked' : ''} ${locked ? 'disabled' : ''} />
              <span>Permis de Bâtir / Construire</span>
            </div>
            <div style="font-size:0.8rem;color:#6e695e;margin-top:6px;">
              Autorisation complète de construction avec plans cotés, note de calcul ONIGC et visas ONAC.
            </div>
          </label>
        </div>

        <div style="max-width:460px;">
          <label style="display:block;font-size:0.82rem;font-weight:700;color:#042e38;margin-bottom:6px;">
            Mairie / Commune compétente *
          </label>
          <select id="wizMairieSelect" class="filter-select" ${locked ? 'disabled' : ''}>
            ${allMairies.map((m) => `<option value="${esc(m)}" ${m === d.mairieCible ? 'selected' : ''}>${esc(m)}</option>`).join('')}
          </select>
        </div>

        <div class="permis-stage-footer">
          <button type="button" class="btn btn-outline" data-goto-step="1">← Étape précédente</button>
          <button type="button" class="btn btn-primary" id="saveStep2Btn" ${state.busy ? 'disabled' : ''}>
            ${locked ? 'Continuer vers les pièces →' : 'Enregistrer et continuer →'}
          </button>
        </div>
      `;
    }

    if (step === 3) {
      const pieces =
        Array.isArray(d.pieces) && d.pieces.length > 0
          ? d.pieces
          : [...(d.acquiredPieces || []), ...(d.missingPieces || [])];
      const prog = d.piecesProgress || { provided: 0, total: pieces.length };
      return `
        <div class="permis-stage-header">
          <div>
            <div class="permis-stage-kicker">ÉTAPE 3 SUR 5 · COMPLÉTUDE (${prog.provided} / ${prog.total} PIÈCES)</div>
            <h2 class="permis-stage-title">Déposer vos pièces justificatives</h2>
          </div>
        </div>
        <p style="font-size:0.86rem;color:#6e695e;margin:0 0 14px;">
          Les plans et devis issus de votre commande <strong>SIDI-CAM</strong> sont déjà pré-attachés. Déposez ci-dessous les pièces manquantes (PDF ou image) ; la complétude se met à jour instantanément.
        </p>

        <div>
          ${pieces.map((pc) => {
            const ok = pc.status === 'fourni';
            return `
              <div class="permis-piece-row ${ok ? 'is-provided' : ''}">
                <div>
                  <div style="font-weight:700;font-size:0.88rem;color:#042e38;">
                    ${ok ? '✓' : '○'} ${esc(pc.label)}
                  </div>
                  <div style="font-size:0.76rem;color:#6e695e;margin-top:2px;">
                    ${ok ? `Fourni${pc.fileName ? ` : ${esc(pc.fileName)}` : ''}` : 'Pièce manquante — format PDF, JPG ou PNG'}
                  </div>
                </div>
                <label class="btn ${ok ? 'btn-outline' : 'btn-primary'} btn-sm" style="cursor:pointer;padding:6px 12px;font-size:0.78rem;">
                  <span data-upload-label="${esc(pc.key)}">${ok ? 'Remplacer' : '📤 Joindre fichier'}</span>
                  <input type="file" accept=".pdf,image/*" style="display:none;" data-wiz-upload="${esc(pc.key)}" />
                </label>
              </div>
            `;
          }).join('')}
        </div>

        <div class="permis-stage-footer">
          <button type="button" class="btn btn-outline" data-goto-step="2">← Étape précédente</button>
          <button type="button" class="btn btn-primary" data-goto-step="4">
            Continuer vers l'évaluation des frais →
          </button>
        </div>
      `;
    }

    if (step === 4) {
      const fees = d.mairieFeeBreakdown || {};
      const locked = d.paiementMairieStatut === 'paye';
      return `
        <div class="permis-stage-header">
          <div>
            <div class="permis-stage-kicker">ÉTAPE 4 SUR 5 · DROITS MUNICIPAUX EN FCFA</div>
            <h2 class="permis-stage-title">Évaluation des frais à payer à la Mairie</h2>
          </div>
        </div>
        <p style="font-size:0.86rem;color:#6e695e;margin:0 0 14px;">
          Les frais municipaux de <strong>${esc(d.mairieCible)}</strong> comprennent la taxe communale (1 % du devis estimatif), les timbres et la visite technique.
        </p>

        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px;">
          <label style="font-size:0.82rem;font-weight:700;color:#042e38;">Montant estimatif des travaux (FCFA) :</label>
          <input type="number" id="wizDevisAmount" min="0" step="100000" value="${Number(d.montantEstimeTravaux || 0)}" class="filter-select" style="width:190px;" ${locked ? 'disabled' : ''} />
          ${!locked ? '<button type="button" id="wizRecalcFeesBtn" class="btn btn-outline btn-sm">Recalculer</button>' : ''}
        </div>

        <table class="permis-fee-table">
          <tr><th>Taxe municipale (1 % du devis estimatif)</th><td>${formatDual(fees.taxe1Pct || 0)}</td></tr>
          <tr><th>Timbres communaux &amp; formulaires</th><td>${formatDual(fees.fraisTimbre || 0)}</td></tr>
          <tr><th>Frais d'étude technique &amp; visite de site</th><td>${formatDual(fees.fraisEtudeVisite || 0)}</td></tr>
          <tr>
            <th style="font-size:1rem;color:#042e38;">Total à régler à la Mairie</th>
            <td style="font-size:1.05rem;color:#3d879b;">${formatDual(d.totalAPayerMairie || 0)}</td>
          </tr>
        </table>

        <div class="permis-stage-footer">
          <button type="button" class="btn btn-outline" data-goto-step="3">← Étape précédente</button>
          <button type="button" class="btn btn-primary" data-goto-step="5">
            Continuer vers le paiement Mairie →
          </button>
        </div>
      `;
    }

    // Step 5: Paiement Mairie & QR
    const bank = d.mairieBankAccount || {};
    const pay = d.latestMairiePayment;
    const isPaid = d.paiementMairieStatut === 'paye';
    const isPending = d.paiementMairieStatut === 'en_attente';
    const qrLib = global.SIDICAM_QR;
    const verifyUrl = qrLib ? qrLib.buildPermisVerifyUrl(d.qrCodeToken) : `verify-permis.html?token=${encodeURIComponent(d.qrCodeToken)}`;
    const qrSvg = qrLib ? qrLib.renderQrSvgString(verifyUrl, { size: 148, level: 'H', showLogo: true }) : '';

    return `
      <div class="permis-stage-header">
        <div>
          <div class="permis-stage-kicker">ÉTAPE 5 SUR 5 · RÈGLEMENT DIRECT RECETTE MUNICIPALE</div>
          <h2 class="permis-stage-title">Paiement des frais à la Mairie &amp; Accusé QR</h2>
        </div>
        <span style="padding:5px 12px;border-radius:999px;font-size:0.78rem;font-weight:700;background:${isPaid ? '#3d879b' : '#042e38'};color:#ffffff;">
          ${isPaid ? '✓ Frais Mairie payés' : isPending ? '⏳ Paiement en attente de confirmation' : 'À régler à la Mairie'}
        </span>
      </div>

      <div class="permis-bank-box">
        <div style="font-weight:800;font-size:0.9rem;margin-bottom:2px;">🏦 Compte bénéficiaire (propriété exclusive de la Mairie)</div>
        <div><strong>Mairie :</strong> ${esc(d.mairieCible)} · <strong>Banque :</strong> ${esc(bank.banqueNom || '—')}</div>
        <div><strong>Intitulé :</strong> ${esc(bank.intituleCompte || '—')}</div>
        <div><strong>RIB / IBAN :</strong> <span style="font-family:monospace;font-weight:700;">${esc(bank.ribIban || 'Non renseigné')}</span></div>
        <div style="margin-top:4px;"><strong>Montant total à régler :</strong> ${formatDual(d.totalAPayerMairie || 0)}</div>
      </div>

      ${isPaid && pay
        ? `
          <div class="permis-alert">
            <strong>Quittance Mairie confirmée :</strong> ${esc(pay.id)} · Jeton : <span style="font-family:monospace;">${esc(pay.quittanceToken)}</span><br/>
            Référence : <strong>${esc(pay.referenceBancaire)}</strong> · Montant crédité : <strong>${formatDual(pay.montantFcfa)}</strong>
          </div>
        `
        : `
          <div style="display:grid;gap:10px;max-width:540px;">
            <div>
              <label style="display:block;font-size:0.8rem;font-weight:700;color:#042e38;margin-bottom:4px;">Canal de règlement vers la Mairie</label>
              <select id="wizPayChannel" class="filter-select">
                <option value="bank">Virement bancaire direct vers RIB Mairie</option>
                <option value="card">Carte Visa / Mastercard (Recette Mairie)</option>
                <option value="mtn_momo">MTN MoMo (Trésor / Recette Mairie)</option>
                <option value="orange_money">Orange Money (Trésor / Recette Mairie)</option>
              </select>
            </div>
            <div>
              <label style="display:block;font-size:0.8rem;font-weight:700;color:#042e38;margin-bottom:4px;">Référence bordereau / transaction (optionnel)</label>
              <input type="text" id="wizBankRef" class="filter-select" placeholder="Ex : VIR-YDE5-2026-001" />
            </div>
            <div>
              <button type="button" id="wizPayMairieBtn" class="btn btn-primary" ${state.busy ? 'disabled' : ''}>
                ${state.busy ? 'Traitement en cours…' : '🔒 Régler les frais Mairie maintenant'}
              </button>
            </div>
          </div>
        `}

      <div class="permis-qr-panel">
        <div style="font-size:0.84rem;color:#042e38;display:grid;gap:5px;">
          <div style="font-weight:800;">Certificat &amp; Jeton QR officiel : ${esc(d.numeroDossier)}</div>
          <div>Jeton : <span style="font-family:monospace;">${esc(d.qrCodeToken)}</span></div>
          <div>Dépôt complet : <strong>${formatDateFr(d.dateDepot)}</strong> · Échéance instruction : <strong>${formatDateFr(d.dateEcheanceInstruction)}</strong></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
            <button type="button" id="wizDlQrBtn" class="btn btn-outline btn-sm">⬇ Télécharger QR (PNG)</button>
            <a href="verify-permis.html?token=${encodeURIComponent(d.qrCodeToken)}&client=1" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">
              Ouvrir l'accusé imprimable ↗
            </a>
          </div>
        </div>
        <div style="text-align:center;">${qrSvg}</div>
      </div>

      <div class="permis-stage-footer">
        <button type="button" class="btn btn-outline" data-goto-step="4">← Étape précédente</button>
        <a href="index.html" class="btn btn-outline">Terminer et revenir à l'accueil</a>
      </div>
    `;
  }

  function bindStageEvents() {
    const contentEl = document.getElementById('permisStageContent');
    if (!contentEl) return;

    contentEl.querySelectorAll('[data-goto-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = Number(btn.getAttribute('data-goto-step'));
        if (isStepUnlocked(target)) {
          state.currentStep = target;
          state.error = '';
          state.notice = '';
          render();
        }
      });
    });

    document.getElementById('step1OrderForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      state.orderIdInput = document.getElementById('wizOrderId')?.value.trim() || '';
      state.contactInput = document.getElementById('wizContact')?.value.trim() || '';
      initDossierFromOrder(state.orderIdInput, state.contactInput, 'implanter');
    });

    document.getElementById('step1TokenForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      state.tokenInput = document.getElementById('wizToken')?.value.trim() || '';
      loadDossierByToken(state.tokenInput, true);
    });

    contentEl.querySelectorAll('input[name="wizPermisType"]').forEach((r) => {
      r.addEventListener('change', () => {
        contentEl.querySelectorAll('.permis-choice-card').forEach((card) => card.classList.remove('is-selected'));
        r.closest('.permis-choice-card')?.classList.add('is-selected');
      });
    });

    document.getElementById('saveStep2Btn')?.addEventListener('click', async () => {
      if (!state.dossier) return;
      if (state.dossier.paiementMairieStatut === 'paye') {
        state.currentStep = 3;
        render();
        return;
      }
      const typeVal = contentEl.querySelector('input[name="wizPermisType"]:checked')?.value || state.dossier.typePermis;
      const mairieVal = document.getElementById('wizMairieSelect')?.value || state.dossier.mairieCible;
      state.busy = true;
      state.error = '';
      render();
      try {
        const r = await fetch('/api/public/permis/update-meta', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: state.dossier.qrCodeToken,
            typePermis: typeVal,
            mairieCible: mairieVal,
          }),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok || !data.dossier) {
          state.error = data.error || 'Impossible de mettre à jour le type ou la mairie.';
        } else {
          state.dossier = data.dossier;
          state.currentStep = 3;
        }
      } finally {
        state.busy = false;
        render();
      }
    });

    contentEl.querySelectorAll('input[data-wiz-upload]').forEach((inp) => {
      inp.addEventListener('change', async (ev) => {
        const file = ev.target.files && ev.target.files[0];
        const key = inp.getAttribute('data-wiz-upload');
        if (!file || !key || !state.dossier) return;
        const lbl = contentEl.querySelector(`[data-upload-label="${key}"]`);
        if (lbl) lbl.textContent = 'Envoi…';
        try {
          const r = await fetch(
            `/api/public/permis/upload-piece?token=${encodeURIComponent(state.dossier.qrCodeToken)}&pieceKey=${encodeURIComponent(key)}&filename=${encodeURIComponent(file.name)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': file.type || 'application/octet-stream' },
              body: file,
            }
          );
          const data = await r.json().catch(() => ({}));
          if (!r.ok || !data.dossier) throw new Error(data.error || 'Échec upload');
          state.dossier = data.dossier;
          state.notice = `Pièce « ${file.name} » enregistrée.`;
          render();
        } catch (err) {
          state.error = err.message || 'Erreur lors du dépôt de la pièce.';
          render();
        }
      });
    });

    document.getElementById('wizRecalcFeesBtn')?.addEventListener('click', async () => {
      if (!state.dossier) return;
      const amt = Number(document.getElementById('wizDevisAmount')?.value || 0);
      state.busy = true;
      render();
      try {
        const r = await fetch('/api/public/permis/update-devis-amount', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: state.dossier.qrCodeToken, montantEstimeTravaux: amt }),
        });
        const data = await r.json().catch(() => ({}));
        if (r.ok && data.dossier) {
          state.dossier = data.dossier;
          state.notice = 'Droits municipaux recalculés.';
        }
      } finally {
        state.busy = false;
        render();
      }
    });

    document.getElementById('wizPayMairieBtn')?.addEventListener('click', async () => {
      if (!state.dossier) return;
      const canal = document.getElementById('wizPayChannel')?.value || 'bank';
      const ref = document.getElementById('wizBankRef')?.value.trim() || '';
      state.busy = true;
      state.error = '';
      render();
      try {
        const r = await fetch('/api/public/permis/pay-mairie', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: state.dossier.qrCodeToken,
            canal,
            referenceBancaire: ref,
            confirmImmediate: true,
          }),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok || !data.dossier) {
          state.error = data.error || 'Échec du paiement Mairie.';
        } else {
          state.dossier = data.dossier;
          state.notice =
            data.payment && data.payment.statut === 'paye'
              ? 'Paiement Mairie confirmé ! Votre quittance et votre QR Code officiel sont prêts.'
              : 'Ordre de virement enregistré (en attente de confirmation par la Mairie).';
        }
      } finally {
        state.busy = false;
        render();
      }
    });

    document.getElementById('wizDlQrBtn')?.addEventListener('click', () => {
      if (!state.dossier || !global.SIDICAM_QR) return;
      const url = global.SIDICAM_QR.buildPermisVerifyUrl(state.dossier.qrCodeToken);
      global.SIDICAM_QR.downloadQrPng(url, `${state.dossier.numeroDossier || 'PERMIS'}-QR.png`, { size: 512 });
    });
  }

  function render() {
    renderVerticalMenu();
    const contentEl = document.getElementById('permisStageContent');
    if (!contentEl) return;

    const alerts = [
      state.error ? `<div class="permis-alert permis-alert--warn">⚠ ${esc(state.error)}</div>` : '',
      state.notice ? `<div class="permis-alert">${esc(state.notice)}</div>` : '',
    ].join('');

    contentEl.innerHTML = alerts + renderStepBody();
    bindStageEvents();
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mainNav = document.getElementById('mainNav');
    if (mobileMenuBtn && mainNav) {
      mobileMenuBtn.addEventListener('click', () => mainNav.classList.toggle('is-open'));
      mainNav.querySelectorAll('a').forEach((a) => {
        a.addEventListener('click', () => mainNav.classList.remove('is-open'));
      });
    }

    await loadMairies();
    const params = new URLSearchParams(global.location.search);
    const urlToken = (params.get('token') || '').trim();
    const urlOrder = (params.get('order') || '').trim();
    const urlContact = (params.get('contact') || '').trim();

    if (urlOrder && urlContact) {
      state.orderIdInput = urlOrder;
      state.contactInput = urlContact;
      await initDossierFromOrder(urlOrder, urlContact, 'implanter');
      return;
    }

    let savedToken = urlToken;
    if (!savedToken) {
      try {
        savedToken = global.localStorage.getItem(STORAGE_KEY) || '';
      } catch (_) {}
    }
    if (savedToken) {
      state.tokenInput = savedToken;
      await loadDossierByToken(savedToken, true);
      return;
    }
    render();
  });
})(window);
