/**
 * SIDI-CAM — Page Détail d'un Modèle (plan.html?id=...)
 * Inspirée de la fiche modèle ConstruireOnline, synchronisée avec SQLite
 * Master Design SARL — Yaoundé, Cameroun
 */
(function (global) {
  'use strict';

  let toastTimer = null;
  let detailData = null;
  let activeMedia = null; // { url, kind: 'photo' | 'blueprint-img' | 'blueprint-pdf' | 'blueprint-placeholder', label }
  let selectedPack = 'full'; // 'full' | 'calc'
  let selectedFlexKeys = [];
  let customNotes = '';
  let activeTab = 'overview'; // 'overview' | 'specs' | 'deliverables'
  let selectedZoneId = 'yde';

  function isImagePath(url) {
    return /\.(png|jpe?g|webp|svg|gif)(\?.*)?$/i.test(String(url || ''));
  }

  function isPdfPath(url) {
    return /\.pdf(\?.*)?$/i.test(String(url || ''));
  }

  function isRealFilePath(url) {
    const s = String(url || '');
    return s.startsWith('uploads/') || s.startsWith('/uploads/') || s.startsWith('assets/') || s.startsWith('http');
  }

  function formatBlueprintLabel(filePath, index) {
    const raw = String(filePath || '').split('/').pop() || `Plan ${index + 1}`;
    const cleaned = raw
      .replace(/^\d+-[a-f0-9]+-/i, '')
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    return cleaned || `Plan coté ${index + 1}`;
  }

  function buildMediaItems(project) {
    const photos = Array.from(
      new Set([project.mainImage, ...(project.gallery3d || [])].filter(Boolean))
    ).map((url, idx) => ({
      url,
      kind: 'photo',
      label: `Vue 3D ${idx + 1}`,
    }));

    const blueprints = (project.blueprintFiles || [])
      .filter(Boolean)
      .map((bp, idx) => {
        const label = formatBlueprintLabel(bp, idx);
        if (isRealFilePath(bp) && isImagePath(bp)) {
          return { url: bp, kind: 'blueprint-img', label };
        }
        if (isRealFilePath(bp) && isPdfPath(bp)) {
          return { url: bp, kind: 'blueprint-pdf', label };
        }
        return { url: bp, kind: 'blueprint-placeholder', label };
      });

    return { photos, blueprints, all: [...photos, ...blueprints] };
  }

  function getBioclimLabel(key, lang) {
    const list = (global.SIDICAM.data && global.SIDICAM.data.BIOCLIMATIC_CHOICES) || [];
    const found = list.find((item) => item.id === key);
    return found ? found[lang] || found.fr : key;
  }

  function showToast(msg) {
    const el = document.getElementById('toastNotice');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3200);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getRequestedPlanId() {
    const params = new URLSearchParams(global.location.search);
    const defaultPlan = global.SIDICAM.data.PLANS[0];
    return params.get('id') || (defaultPlan ? defaultPlan.id : 'MD-BTC-115');
  }

  function getActiveFlexList(project) {
    const flexObj = project.flexOptions || {};
    const fallback = global.SIDICAM.data.FLEXPLAN_OPTIONS || [];
    const entries = Object.keys(flexObj)
      .map((key) => {
        const item = flexObj[key];
        if (!item || item.active === false) return null;
        return {
          id: key,
          label: item.label || key,
          price: Number(item.price) || 0,
        };
      })
      .filter(Boolean);

    if (entries.length > 0) return entries;
    return fallback.map((opt) => ({
      id: opt.id,
      label: opt.fr.name,
      price: opt.price,
    }));
  }

  function getDiscountedFormulaPrice(proj, formulaId) {
    const { computeFormulaPrice, applyActivePromotion, ACTIVE_PROMOTIONS } = global.SIDICAM.data;
    const raw = computeFormulaPrice(proj, formulaId);
    const promos = (detailData && detailData.activePromotions) || ACTIVE_PROMOTIONS || [];
    if (typeof applyActivePromotion !== 'function') {
      return { finalPrice: raw, originalPrice: raw, discountPercent: 0, promo: null };
    }
    return applyActivePromotion(raw, proj, promos);
  }

  function computeSelectedTotal(project) {
    const promoInfo = getDiscountedFormulaPrice(project, selectedPack);
    const basePrice = promoInfo.finalPrice;

    const flexList = getActiveFlexList(project);
    const flexSum = selectedFlexKeys.reduce((acc, key) => {
      const found = flexList.find((f) => f.id === key);
      return acc + (found ? found.price : 0);
    }, 0);

    return { basePrice, promoInfo, flexSum, total: basePrice + flexSum };
  }

  function computeConstructionBudget(project, simulatorConfig, pricing) {
    const { SIMULATOR_DEFAULTS, DEFAULT_PRICING } = global.SIDICAM.config;
    const surface = Number(project.surfaceHabitable) || 100;
    const typ = String(project.typology || '').toLowerCase();
    const typeKey = typ.includes('r+') || typ.includes('immeuble')
      ? 'r2r3'
      : typ.includes('duplex')
      ? 'r1'
      : 'plain-pied';

    const sys = String(project.constructiveSystem || '').toLowerCase();
    const sysKey = sys.includes('btc') || sys.includes('pierre') || sys.includes('bois')
      ? 'btc'
      : 'parpaing';

    const baseRate =
      (simulatorConfig && simulatorConfig.baseRatePerSqm && simulatorConfig.baseRatePerSqm[typeKey]) ||
      SIMULATOR_DEFAULTS.baseRatePerSqm[typeKey] ||
      SIMULATOR_DEFAULTS.baseRatePerSqm['plain-pied'];
    const sysMult = (simulatorConfig && simulatorConfig.systemMultiplier && simulatorConfig.systemMultiplier[sysKey]) || 1;
    const zones = (pricing && pricing.zones && pricing.zones.length > 0 ? pricing.zones : DEFAULT_PRICING.zones);
    const zone = zones.find((z) => z.id === selectedZoneId) || zones[0];
    const ratePerSqm = Math.round((baseRate * sysMult * (zone ? zone.coeff : 1)) / 100) * 100;
    return {
      ratePerSqm,
      total: ratePerSqm * surface,
      zoneName: zone ? zone.name : 'Cameroun',
      zones,
    };
  }

  function openLightbox(src, isBlueprint) {
    const modal = document.getElementById('lightboxModal');
    const img = document.getElementById('lightboxImg');
    const wm = document.getElementById('lightboxWatermark');
    if (!modal || !img) return;
    img.src = src;
    if (wm) wm.style.display = isBlueprint ? 'block' : 'none';
    modal.classList.add('is-open');
  }

  function closeLightbox() {
    const modal = document.getElementById('lightboxModal');
    if (modal) modal.classList.remove('is-open');
  }

  function render() {
    const root = document.getElementById('planDetailRoot');
    if (!root || !detailData) return;

    const { getLang, renderDualPriceHtml, formatDualPriceText, t } = global.SIDICAM.i18n;
    const {
      DOSSIER_FORMULAS,
      computeFormulaPrice,
      MODULE_NAMES,
      getValidationBadgeLabel,
    } = global.SIDICAM.data;
    const lang = getLang();
    const { project, front, engineer, similar, pricing, simulatorConfig } = detailData;

    const title = (front && front.title && front.title[lang]) || project.name;
    document.title = `${title} (${project.id}) | SIDI-CAM — Master Design SARL`;

    const bcTyp = document.getElementById('bcTypology');
    const bcTitle = document.getElementById('bcTitle');
    if (bcTyp) bcTyp.textContent = project.typology || 'Modèle';
    if (bcTitle) bcTitle.textContent = `${title} (${project.id})`;

    const media = buildMediaItems(project);
    if (!activeMedia || !media.all.some((m) => m.url === activeMedia.url)) {
      activeMedia = media.all[0] || {
        url: 'assets/plans/plan-mfoundi-btc.jpg',
        kind: 'photo',
        label: 'Vue 1',
      };
    }
    const isActiveBlueprint = activeMedia.kind !== 'photo';
    const realBlueprints = media.blueprints.filter(
      (b) => b.kind === 'blueprint-img' || b.kind === 'blueprint-pdf'
    );

    const flexList = getActiveFlexList(project);
    const totals = computeSelectedTotal(project);
    const { basePrice, total } = totals;
    const budget = computeConstructionBudget(project, simulatorConfig, pricing);
    const activeFormula =
      DOSSIER_FORMULAS.find((f) => f.id === selectedPack) || DOSSIER_FORMULAS[0];

    const dqe = project.dqeQuantities || { cementBags: 0, steelKg: 0, blocksCount: 0, timberM3: 0 };
    const deliverablesSummary =
      (front && front.deliverables && front.deliverables[lang]) || [];
    const roomsList = (front && front.rooms && front.rooms[lang]) || [];
    const bioclimNote =
      (front && front.bioclimaticNote && front.bioclimaticNote[lang]) || '';
    const complianceNote =
      (front && front.compliance && front.compliance[lang]) ||
      (project.norms || []).join(' · ');

    const isEn = lang === 'en';

    root.innerHTML = `
      <!-- ================= HERO PRODUIT 2 COLONNES ================= -->
      <section class="detail-hero-section">
        <div class="container">
          <div class="detail-hero-grid">
            <!-- Colonne gauche : Galerie + Bandeau 6 caractéristiques -->
            <div>
              <div class="detail-gallery-card">
                <div class="detail-main-stage ${isActiveBlueprint ? 'is-blueprint' : ''}" id="detailMainStage" oncontextmenu="return false;" title="${isEn ? 'Click to enlarge' : 'Cliquer pour agrandir'}">
                  ${activeMedia.kind === 'blueprint-pdf'
                    ? `<iframe src="${escapeHtml(activeMedia.url)}#toolbar=0&navpanes=0" title="${escapeHtml(activeMedia.label)}"></iframe>
                       <div class="blueprint-watermark-overlay"></div>`
                    : activeMedia.kind === 'blueprint-placeholder'
                    ? `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px;text-align:center;color:var(--md-anthracite-blue);position:relative;">
                         <div class="blueprint-watermark-overlay"></div>
                         <div style="font-family:var(--font-display);font-size:1.35rem;text-transform:uppercase;z-index:3;">📐 ${escapeHtml(activeMedia.label)}</div>
                         <p style="max-width:420px;font-size:0.86rem;color:var(--md-warm-anthracite);margin:8px 0 0;z-index:3;">
                           ${isEn
                             ? 'Dimensioned blueprint included in the full PDF/DWG package. Upload a PNG/JPG/PDF preview in the Back-Office (Tab 4) to display it here.'
                             : 'Plan coté filigrané inclus dans le dossier PDF/DWG. Déposez un aperçu PNG/JPG/PDF dans le Back-Office (Onglet 4) pour le visualiser ici.'}
                         </p>
                       </div>`
                    : `<img src="${escapeHtml(activeMedia.url)}" alt="${escapeHtml(activeMedia.label)}" id="detailMainImg" draggable="false" style="${activeMedia.url === project.mainImage ? `object-position:${escapeHtml(project.mainImagePosition || '50% 50%')};` : ''}" />
                       ${activeMedia.kind === 'blueprint-img' ? '<div class="blueprint-watermark-overlay"></div>' : ''}`}
                  <div class="detail-stage-badges" style="z-index:4;">
                    <span class="tech-badge tech-badge--onigc">
                      ${isActiveBlueprint
                        ? `📐 ${escapeHtml(activeMedia.label)}`
                        : `✓ ${escapeHtml(getValidationBadgeLabel(project, lang))}`}
                    </span>
                    <span class="tech-badge tech-badge--material">${escapeHtml(project.constructiveSystem)}</span>
                  </div>
                  ${activeMedia.kind === 'photo' || activeMedia.kind === 'blueprint-img'
                    ? `<button type="button" class="detail-zoom-btn" id="openLightboxBtn" style="z-index:4;">
                         ⤢ ${isEn ? 'Full screen' : 'Agrandir le visuel'}
                       </button>`
                    : activeMedia.kind === 'blueprint-pdf'
                    ? `<a href="${escapeHtml(activeMedia.url)}" target="_blank" class="detail-zoom-btn" style="z-index:4;text-decoration:none;">
                         ⤢ ${isEn ? 'Open PDF' : 'Ouvrir le PDF'}
                       </a>`
                    : ''}
                </div>

                <div class="detail-thumbs-row">
                  ${media.all
                    .map((item, idx) => {
                      const activeCls = item.url === activeMedia.url ? 'is-active' : '';
                      if (item.kind === 'photo') {
                        return `
                          <button type="button" class="detail-thumb-btn ${activeCls}" data-media-idx="${idx}" aria-label="${escapeHtml(item.label)}">
                            <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.label)}" />
                          </button>
                        `;
                      }
                      if (item.kind === 'blueprint-img') {
                        return `
                          <button type="button" class="detail-thumb-btn ${activeCls}" data-media-idx="${idx}" title="${escapeHtml(item.label)}" style="background:#ffffff;">
                            <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.label)}" style="object-fit:contain;padding:2px;" />
                            <span class="detail-thumb-tag">PLAN</span>
                          </button>
                        `;
                      }
                      return `
                        <button type="button" class="detail-thumb-btn ${activeCls}" data-media-idx="${idx}" title="${escapeHtml(item.label)}">
                          <div class="detail-thumb-blueprint">
                            <span>📐 PLAN COTÉ</span>
                            <span style="opacity:0.78;font-size:0.58rem;margin-top:2px;max-width:84px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(item.label)}</span>
                          </div>
                        </button>
                      `;
                    })
                    .join('')}
                </div>
              </div>

              <!-- 6 KPIs techniques (style ConstruireOnline) -->
              <div class="detail-specs-strip">
                <div class="spec-kpi-tile">
                  <div class="spec-kpi-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
                  </div>
                  <div>
                    <div class="spec-kpi-label">${isEn ? 'Living area' : 'Surface habitable'}</div>
                    <div class="spec-kpi-val">${project.surfaceHabitable} m²</div>
                  </div>
                </div>

                <div class="spec-kpi-tile">
                  <div class="spec-kpi-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5L12 3l9 7.5V21H3V10.5z"/></svg>
                  </div>
                  <div>
                    <div class="spec-kpi-label">${isEn ? 'Annex / Veranda' : 'Surface annexe'}</div>
                    <div class="spec-kpi-val">+ ${project.surfaceAnnexe || 0} m²</div>
                  </div>
                </div>

                <div class="spec-kpi-tile">
                  <div class="spec-kpi-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8"/><path d="M3 16l9 5 9-5"/></svg>
                  </div>
                  <div>
                    <div class="spec-kpi-label">${isEn ? 'Footprint' : 'Emprise au sol'}</div>
                    <div class="spec-kpi-val">${project.length} × ${project.width} m</div>
                  </div>
                </div>

                <div class="spec-kpi-tile">
                  <div class="spec-kpi-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 20h20M4 20V8l8-4 8 4v12"/></svg>
                  </div>
                  <div>
                    <div class="spec-kpi-label">${isEn ? 'Min. plot size' : 'Terrain min.'}</div>
                    <div class="spec-kpi-val">${project.plotMinLength || project.length + 4} × ${project.plotMinWidth || project.width + 4} m</div>
                  </div>
                </div>

                <div class="spec-kpi-tile">
                  <div class="spec-kpi-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 18v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5"/><path d="M4 11V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M2 18h20"/></svg>
                  </div>
                  <div>
                    <div class="spec-kpi-label">${isEn ? 'Bedrooms' : 'Chambres'}</div>
                    <div class="spec-kpi-val">${project.bedrooms}${project.suites ? ` (${project.suites} suite${project.suites > 1 ? 's' : ''})` : ''}</div>
                  </div>
                </div>

                <div class="spec-kpi-tile">
                  <div class="spec-kpi-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M9 12h6M12 9v6"/></svg>
                  </div>
                  <div>
                    <div class="spec-kpi-label">${isEn ? 'Bath & Parking' : 'SDB & Parking'}</div>
                    <div class="spec-kpi-val">${project.bathrooms || 1} SDB · ${project.parking || 1} pkg</div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Colonne droite : Boîte d'achat & Configurateur de Pack -->
            <aside class="detail-buy-box" aria-label="Configuration du dossier">
              <div class="detail-ref-row">
                <span class="detail-eyebrow">${escapeHtml(project.typology)} · RÉF. ${escapeHtml(project.id)}</span>
                <a href="verify.html?qr=${encodeURIComponent(project.qrCodeId || project.id)}" target="_blank" rel="noopener noreferrer" class="detail-qr-pill" style="text-decoration:none;" title="${escapeHtml(MODULE_NAMES.municipalityVerifier)}">QR ${escapeHtml(project.qrCodeId || project.id)} ↗</a>
              </div>

              <h1 class="detail-title">${escapeHtml(title)}</h1>
              <p class="detail-subtitle">
                ${escapeHtml(project.style || 'Architecture bioclimatique')} · ${escapeHtml(project.constructiveSystem)}
              </p>

              <!-- Sélecteur de formule (Dossier Complet / Plans archi seuls / Structure & DQE seuls) -->
              <div class="detail-pack-label" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <span>${isEn ? '1. Choose your engineering package' : '1. Choisissez votre formule de dossier'}</span>
                ${totals.promoInfo && totals.promoInfo.discountPercent > 0 && totals.promoInfo.promo
                  ? `<span class="tech-badge tech-badge--promo">-${totals.promoInfo.discountPercent} % • ${escapeHtml(totals.promoInfo.promo.nom_evenement)}</span>`
                  : ''}
              </div>
              <div class="pack-options-list">
                ${DOSSIER_FORMULAS.map((formula) => {
                  const isSel = selectedPack === formula.id;
                  const fText = formula[lang] || formula.fr;
                  const fPromo = getDiscountedFormulaPrice(project, formula.id);
                  return `
                    <label class="pack-option-card ${isSel ? 'is-selected' : ''}">
                      <div class="pack-option-left">
                        <input type="radio" name="packType" value="${escapeHtml(formula.id)}" ${isSel ? 'checked' : ''} />
                        <div>
                          <div class="pack-option-title">${escapeHtml(fText.title)}</div>
                          <div class="pack-option-desc">${escapeHtml(fText.desc)}</div>
                        </div>
                      </div>
                      <div style="text-align:right;">
                        ${fPromo.discountPercent > 0 ? `<div class="plan-price-old">${renderDualPriceHtml(fPromo.originalPrice, { variant: 'compact' })}</div>` : ''}
                        <strong class="pack-option-price">${renderDualPriceHtml(fPromo.finalPrice, { variant: 'stacked' })}</strong>
                      </div>
                    </label>
                  `;
                }).join('')}
              </div>

              <!-- Options FlexPlan à la carte -->
              <div class="detail-flex-accordion">
                <div class="detail-pack-label" style="margin-bottom:4px;">
                  ${isEn ? '2. Optional FlexPlan Customizations' : '2. Adaptations FlexPlan à la carte (optionnel)'}
                </div>
                <div style="font-size:0.76rem;color:var(--md-warm-anthracite);">
                  ${isEn ? 'Tailored by Master Design engineers in 48h–72h' : 'Modifié sur mesure par les ingénieurs Master Design sous 48h–72h'}
                </div>

                <div class="detail-flex-list">
                  ${flexList
                    .map((opt) => {
                      const checked = selectedFlexKeys.includes(opt.id);
                      return `
                        <div class="detail-flex-item ${checked ? 'is-checked' : ''}">
                          <label>
                            <input type="checkbox" value="${escapeHtml(opt.id)}" ${checked ? 'checked' : ''} data-detail-flex />
                            <span>${escapeHtml(opt.label)}</span>
                          </label>
                          <span class="detail-flex-price">${renderDualPriceHtml(opt.price, { prefix: '+', variant: 'stacked' })}</span>
                        </div>
                      `;
                    })
                    .join('')}
                </div>

                ${selectedFlexKeys.length > 0
                  ? `<div style="margin-top:10px;">
                      <textarea id="detailFlexNotes" class="filter-select" rows="2" placeholder="${isEn ? 'Specify your plot slope, orientation, or layout changes...' : 'Précisez votre terrain (pente, dimensions) ou modifications souhaitées...'}">${escapeHtml(customNotes)}</textarea>
                    </div>`
                  : ''}
              </div>

              <!-- Total dynamique -->
              <div class="detail-total-box">
                <div>
                  <div class="detail-total-label">${isEn ? 'Total dossier price' : 'Total de votre dossier'}</div>
                  <div style="font-size:0.74rem;opacity:0.78;">
                    ${selectedFlexKeys.length > 0
                      ? `${escapeHtml((activeFormula[lang] || activeFormula.fr).summary)} + ${selectedFlexKeys.length} option(s) ${escapeHtml(MODULE_NAMES.flexPlan)}`
                      : escapeHtml((activeFormula[lang] || activeFormula.fr).summary)}
                  </div>
                </div>
                <div class="detail-total-price">${renderDualPriceHtml(total, { variant: 'stacked' })}</div>
              </div>

              <div style="display:grid;gap:9px;">
                <button type="button" class="btn btn-primary btn-block" id="detailAddToCartBtn">
                  ${isEn ? 'Add this package to cart' : 'Commander / Ajouter au panier'}
                </button>
                <a href="#budget-section" class="btn btn-outline btn-block" style="text-align:center;">
                  ${isEn ? 'View construction budget estimate' : 'Voir le budget travaux estimé en FCFA'}
                </a>
              </div>

              <ul class="detail-trust-list">
                <li>✓ <span>${isEn ? 'Certified by' : 'Validé par'} <strong>${escapeHtml(engineer.name)}</strong> (${escapeHtml(engineer.reg)})</span></li>
                <li>✓ <span>${isEn ? 'Digital delivery in 48h–72h (PDF, DWG, Excel DQE)' : 'Livraison numérique 48h–72h (PDF, DWG, DQE Excel)'}</span></li>
                <li>✓ <span>${isEn ? 'Payment: MTN MoMo, Orange Money, Visa, Bank transfer' : 'Paiement : MTN MoMo, Orange Money, Carte Visa, Virement'}</span></li>
              </ul>
            </aside>
          </div>
        </div>
      </section>

      <!-- ================= SECTIONS DÉTAILLÉES ================= -->
      <section class="detail-body-section">
        <div class="container">
          <div class="detail-tabs-bar" role="tablist">
            <button type="button" class="detail-tab-btn ${activeTab === 'overview' ? 'is-active' : ''}" data-detail-tab="overview">
              ${isEn ? 'Architecture & Spaces' : 'Présentation & Distribution'}
            </button>
            <button type="button" class="detail-tab-btn ${activeTab === 'specs' ? 'is-active' : ''}" data-detail-tab="specs">
              ${isEn ? `Technical Datasheet (${MODULE_NAMES.onigcValidation} / ${MODULE_NAMES.onacValidation})` : `Fiche Technique (${MODULE_NAMES.onigcValidation} & ${MODULE_NAMES.onacValidation})`}
            </button>
            <button type="button" class="detail-tab-btn ${activeTab === 'deliverables' ? 'is-active' : ''}" data-detail-tab="deliverables">
              ${isEn ? 'Deliverables & BOQ' : 'Contenu du Dossier & DQE'}
            </button>
          </div>

          <div class="detail-content-grid">
            <!-- Colonne principale selon onglet -->
            <div>
              ${activeTab === 'overview'
                ? `
                  <div class="detail-card">
                    <h2>${isEn ? 'Bioclimatic Design & Architectural Concept' : 'Conception bioclimatique & Parti architectural'}</h2>
                    <p style="margin:0;line-height:1.65;color:var(--md-surface-dark);">
                      ${escapeHtml(bioclimNote)}
                    </p>
                    <div class="detail-bioclim-pills">
                      ${(project.bioclimaticOptions || [])
                        .map((k) => {
                          const lbl = getBioclimLabel(k, lang);
                          return `<span class="detail-bioclim-pill">✓ ${escapeHtml(lbl)}</span>`;
                        })
                        .join('')}
                    </div>
                  </div>

                  ${realBlueprints.length > 0
                    ? `
                      <div class="detail-card">
                        <h2>${isEn ? 'Watermarked Floor Plans & Layouts' : 'Plans d’aménagement cotés (Aperçus filigranés)'}</h2>
                        <p style="margin:0 0 8px;font-size:0.84rem;color:var(--md-warm-anthracite);">
                          ${isEn
                            ? 'Click any floor plan to inspect it full screen. High-resolution unwatermarked PDF & editable DWG files are delivered with your order.'
                            : 'Cliquez sur un plan pour l’agrandir en plein écran. Les versions haute définition sans filigrane (PDF + DWG) sont livrées avec le dossier.'}
                        </p>
                        <div class="detail-blueprints-showcase">
                          ${realBlueprints
                            .map((bp) =>
                              bp.kind === 'blueprint-img'
                                ? `
                                  <div class="blueprint-preview-card" data-bp-zoom="${escapeHtml(bp.url)}" oncontextmenu="return false;">
                                    <div class="blueprint-preview-media">
                                      <img src="${escapeHtml(bp.url)}" alt="${escapeHtml(bp.label)}" draggable="false" />
                                      <div class="blueprint-watermark-overlay"></div>
                                    </div>
                                    <div class="blueprint-preview-caption">
                                      <span>📐 ${escapeHtml(bp.label)}</span>
                                      <span style="color:var(--md-dark-cyan);font-size:0.74rem;">⤢ Agrandir</span>
                                    </div>
                                  </div>
                                `
                                : `
                                  <div class="blueprint-preview-card">
                                    <div class="blueprint-preview-media">
                                      <iframe src="${escapeHtml(bp.url)}#toolbar=0&navpanes=0" style="width:100%;height:100%;border:none;" title="${escapeHtml(bp.label)}"></iframe>
                                      <div class="blueprint-watermark-overlay"></div>
                                    </div>
                                    <div class="blueprint-preview-caption">
                                      <span>📐 ${escapeHtml(bp.label)}</span>
                                      <a href="${escapeHtml(bp.url)}" target="_blank" style="color:var(--md-dark-cyan);font-size:0.74rem;text-decoration:none;">Ouvrir PDF →</a>
                                    </div>
                                  </div>
                                `
                            )
                            .join('')}
                        </div>
                      </div>
                    `
                    : ''}

                  <div class="detail-card">
                    <h2>${isEn ? 'Room Distribution & Layout' : 'Distribution des espaces & Pièces'}</h2>
                    <ul class="detail-rooms-grid">
                      ${roomsList.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
                    </ul>
                  </div>
                `
                : ''}

              ${activeTab === 'specs'
                ? `
                  <div class="detail-card">
                    <h2>${isEn ? 'Complete Technical Datasheet' : 'Fiche technique complète du modèle'}</h2>
                    <table class="tech-spec-table">
                      <tr><th>Référence catalogue</th><td>${escapeHtml(project.id)}</td></tr>
                      <tr><th>Typologie</th><td>${escapeHtml(project.typology)}</td></tr>
                      <tr><th>Style architectural</th><td>${escapeHtml(project.style || 'Bioclimatique contemporain')}</td></tr>
                      <tr><th>Surface habitable / annexe</th><td>${project.surfaceHabitable} m² / +${project.surfaceAnnexe || 0} m²</td></tr>
                      <tr><th>Emprise bâtiment (L × l)</th><td>${project.length} m × ${project.width} m</td></tr>
                      <tr><th>Parcelle minimale conseillée</th><td>${project.plotMinLength || project.length + 4} m × ${project.plotMinWidth || project.width + 4} m</td></tr>
                      <tr><th>Système constructif</th><td>${escapeHtml(project.constructiveSystem)}</td></tr>
                      <tr><th>Fondations préconisées</th><td>${escapeHtml(project.foundationType || 'Adaptées selon étude de sol')}</td></tr>
                      <tr><th>Type de toiture</th><td>${escapeHtml(project.roofType || 'Toiture ventilée')}</td></tr>
                      <tr><th>Normes & Référentiels</th><td>${escapeHtml(complianceNote)}</td></tr>
                      <tr><th>Ingénieur ONIGC / Architecte ONAC validateur</th><td>${escapeHtml(engineer.name)} — ${escapeHtml(engineer.reg)}</td></tr>
                      <tr><th>Visas réglementaires</th><td>${[project.onigcValidated ? `✓ ${MODULE_NAMES.onigcValidation}` : null, project.onacValidated ? `✓ ${MODULE_NAMES.onacValidation}` : null].filter(Boolean).join(' · ') || 'En cours de visa'}</td></tr>
                      <tr><th>${MODULE_NAMES.municipalityVerifier} (Certificat QR)</th><td>${escapeHtml(project.qrCodeId || 'Généré à la livraison')} ${project.qrCodeId ? `— <a href="verify.html?qr=${encodeURIComponent(project.qrCodeId)}" target="_blank" rel="noopener noreferrer" style="color:var(--md-dark-cyan);font-weight:700;">Vérifier / Imprimer le certificat ↗</a>` : ''}</td></tr>
                    </table>
                  </div>
                `
                : ''}

              ${activeTab === 'deliverables'
                ? `
                  <div class="detail-card">
                    <h2>${isEn ? 'Included Technical Deliverables' : 'Pièces & Livrables inclus dans le dossier'}</h2>
                    <ul class="detail-deliverables-list">
                      ${deliverablesSummary.map((item) => `<li><strong style="color:var(--md-dark-cyan);">✓</strong><span>${escapeHtml(item)}</span></li>`).join('')}
                    </ul>

                    <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--md-border);">
                      <div class="detail-pack-label">${isEn ? 'Indicative Key Material Quantities (BOQ / DQE)' : 'Quantitatif indicatif Gros Œuvre (DQE)'}</div>
                      <div class="dqe-metrics-grid">
                        <div class="dqe-metric-box">
                          <span>Ciment CPJ 42.5</span>
                          <strong>${dqe.cementBags || 0} sacs</strong>
                        </div>
                        <div class="dqe-metric-box">
                          <span>Acier HA (Ferraillage)</span>
                          <strong>${dqe.steelKg || 0} kg</strong>
                        </div>
                        <div class="dqe-metric-box">
                          <span>Blocs (BTC / Parpaings)</span>
                          <strong>${dqe.blocksCount || 0} unités</strong>
                        </div>
                        <div class="dqe-metric-box">
                          <span>Bois de charpente local</span>
                          <strong>${dqe.timberM3 || 0} m³</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                `
                : ''}
            </div>

            <!-- Colonne latérale : Budget travaux en direct par zone Cameroun -->
            <aside id="budget-section">
              <div class="detail-budget-panel">
                <div style="font-family:var(--font-display);font-size:0.78rem;letter-spacing:0.08em;color:#ffffff;opacity:0.85;text-transform:uppercase;">
                  ${isEn ? 'LIVE CONSTRUCTION ESTIMATE' : 'ESTIMATION BUDGET CHANTIER LIVE'}
                </div>
                <h3>${isEn ? 'Estimated Build Cost in FCFA' : 'Coût estimatif de réalisation'}</h3>
                <p style="margin:0 0 12px;font-size:0.82rem;opacity:0.82;">
                  ${isEn ? 'Calibrated from Master Design Cameroon materials index' : 'Calibré en direct depuis le référentiel matériaux FCFA Master Design'}
                </p>

                <label for="detailZoneSelect" style="display:block;font-size:0.75rem;opacity:0.85;margin-bottom:5px;">
                  ${isEn ? 'Construction zone in Cameroon' : 'Zone géographique du chantier'}
                </label>
                <select id="detailZoneSelect" class="filter-select" style="color:var(--md-anthracite-blue);font-weight:600;">
                  ${budget.zones
                    .map(
                      (z) => `<option value="${escapeHtml(z.id)}" ${z.id === selectedZoneId ? 'selected' : ''}>${escapeHtml(z.name)} (×${z.coeff})</option>`
                    )
                    .join('')}
                </select>

                <div class="detail-budget-amount">${renderDualPriceHtml(budget.total, { variant: 'stacked-left' })}</div>
                <div style="font-size:0.82rem;opacity:0.88;">
                  ≈ <strong>${formatDualPriceText(budget.ratePerSqm, { suffix: ' / m²' })}</strong> · ${project.surfaceHabitable} m² (${escapeHtml(budget.zoneName)})
                </div>

                <div style="margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.16);font-size:0.78rem;opacity:0.85;line-height:1.5;">
                  💡 ${isEn
                    ? 'Ordering the complete SIDI-CAM dossier with itemized BOQ (DQE) prevents 20%–35% of unexpected site cost overruns.'
                    : 'Le DQE détaillé inclus dans ce dossier sécurise vos achats matériaux et évite en moyenne 20 % à 35 % de surcoûts imprévus sur chantier.'}
                </div>
              </div>

              <div class="detail-card" style="margin-top:16px;">
                <h2 style="font-size:1.05rem;">${isEn ? 'Need custom modifications?' : 'Besoin d’un plan 100 % sur mesure ?'}</h2>
                <p style="margin:0 0 12px;font-size:0.84rem;color:var(--md-warm-anthracite);line-height:1.55;">
                  ${isEn
                    ? 'Our Yaoundé architects & ONIGC engineers adapt any model to your exact land title, slope, or municipal zoning.'
                    : 'Nos architectes et ingénieurs ONIGC à Yaoundé adaptent ce modèle à votre titre foncier, la pente de votre parcelle ou votre programme locatif.'}
                </p>
                <a href="index.html#pro-b2b" class="btn btn-outline btn-sm btn-block" style="text-align:center;">
                  ${isEn ? 'Contact Master Design team' : 'Contacter l’équipe Master Design'}
                </a>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <!-- ================= MODÈLES SIMILAIRES ================= -->
      ${similar && similar.length > 0
        ? `
          <section class="similar-section">
            <div class="container">
              <div style="display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:12px;">
                <div>
                  <div class="section-eyebrow">${isEn ? 'DISCOVER MORE' : 'VOUS AIMEREZ AUSSI'}</div>
                  <h2 class="section-title" style="margin-bottom:0;">${isEn ? 'Similar Certified Models' : 'Modèles similaires du catalogue'}</h2>
                </div>
                <a href="index.html#catalogue" class="detail-back-link">${isEn ? 'Browse full catalog →' : 'Voir tout le catalogue →'}</a>
              </div>

              <div class="similar-grid">
                ${similar
                  .map(
                    (p) => `
                      <article class="plan-card is-clickable" data-similar-id="${escapeHtml(p.id)}">
                        <div class="plan-media">
                          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title[lang] || p.title.fr)}" loading="lazy" style="object-position:${escapeHtml(p.imagePosition || '50% 50%')};" />
                          <div class="plan-badges-top">
                            <span class="tech-badge tech-badge--onigc">${escapeHtml(getValidationBadgeLabel(p, lang))}</span>
                            <span class="tech-badge tech-badge--material">${escapeHtml(p.dominantMaterial[lang] || p.dominantMaterial.fr)}</span>
                          </div>
                          <span class="plan-ref">${escapeHtml(p.id)}</span>
                        </div>
                        <div class="plan-body">
                          <h3 class="plan-title">${escapeHtml(p.title[lang] || p.title.fr)}</h3>
                          <div class="plan-metrics">
                            <div class="metric-item">
                              <span class="metric-label">${t('catalog.card.surface')}</span>
                              <span class="metric-val">${p.surface} m²</span>
                            </div>
                            <div class="metric-item">
                              <span class="metric-label">${t('catalog.card.footprint')}</span>
                              <span class="metric-val">${p.length} × ${p.width} m</span>
                            </div>
                            <div class="metric-item">
                              <span class="metric-label">${t('catalog.card.bedrooms')}</span>
                              <span class="metric-val">${p.bedrooms}</span>
                            </div>
                          </div>
                          <div class="plan-price-row">
                            <span style="font-size:0.78rem;color:var(--md-warm-anthracite);">DWG + PDF + DQE</span>
                            <strong class="plan-price">${renderDualPriceHtml(p.price, { variant: 'stacked' })}</strong>
                          </div>
                        </div>
                      </article>
                    `
                  )
                  .join('')}
              </div>
            </div>
          </section>
        `
        : ''}
    `;

    bindDetailEvents(project, title, basePrice, total, media);
  }

  function bindDetailEvents(project, title, basePrice, total, media) {
    // Gallery thumbnails (3D views + watermarked blueprints)
    document.querySelectorAll('[data-media-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-media-idx'));
        if (media && media.all[idx]) {
          activeMedia = media.all[idx];
          render();
        }
      });
    });

    // Lightbox zoom from main stage
    const openLb = () => {
      if (!activeMedia) return;
      if (activeMedia.kind === 'photo' || activeMedia.kind === 'blueprint-img') {
        openLightbox(activeMedia.url, activeMedia.kind === 'blueprint-img');
      }
    };
    document.getElementById('detailMainStage')?.addEventListener('click', openLb);
    document.getElementById('openLightboxBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openLb();
    });

    // Dedicated blueprint cards zoom
    document.querySelectorAll('[data-bp-zoom]').forEach((card) => {
      card.addEventListener('click', () => {
        openLightbox(card.getAttribute('data-bp-zoom'), true);
      });
    });

    // Pack radio switcher
    document.querySelectorAll('input[name="packType"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        selectedPack = e.target.value;
        render();
      });
    });

    // FlexPlan checkboxes
    document.querySelectorAll('[data-detail-flex]').forEach((cb) => {
      cb.addEventListener('change', () => {
        selectedFlexKeys = Array.from(document.querySelectorAll('[data-detail-flex]:checked')).map(
          (el) => el.value
        );
        render();
      });
    });

    // Custom notes input
    const notesEl = document.getElementById('detailFlexNotes');
    if (notesEl) {
      notesEl.addEventListener('input', (e) => {
        customNotes = e.target.value;
      });
    }

    // Add to Cart button
    document.getElementById('detailAddToCartBtn')?.addEventListener('click', () => {
      const { DOSSIER_FORMULAS } = global.SIDICAM.data;
      const curLang = global.SIDICAM.i18n.getLang();
      const formula =
        (DOSSIER_FORMULAS || []).find((f) => f.id === selectedPack) ||
        (DOSSIER_FORMULAS && DOSSIER_FORMULAS[0]);
      const formulaText = (formula && (formula[curLang] || formula.fr)) || null;
      const packPrefix = formulaText && formulaText.cartTag ? `${formulaText.cartTag} ` : '';
      const finalNotes = (packPrefix + (customNotes || '')).trim();

      global.SIDICAM.cart.addItem({
        planId: project.id,
        packType: selectedPack,
        packLabel: formulaText ? formulaText.title : '',
        basePrice,
        flexOptions: [...selectedFlexKeys],
        notes: finalNotes,
        totalPrice: total,
      });

      showToast(`${title} — ajouté au panier`);
      global.SIDICAM.cart.openDrawer();
    });

    // Detail Tabs
    document.querySelectorAll('[data-detail-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        activeTab = tabBtn.getAttribute('data-detail-tab');
        render();
      });
    });

    // Construction budget zone selector
    document.getElementById('detailZoneSelect')?.addEventListener('change', (e) => {
      selectedZoneId = e.target.value;
      render();
    });

    // Similar model cards navigate to their own detail page
    document.querySelectorAll('[data-similar-id]').forEach((card) => {
      card.addEventListener('click', () => {
        const nextId = card.getAttribute('data-similar-id');
        global.location.href = `plan.html?id=${encodeURIComponent(nextId)}`;
      });
    });
  }

  async function loadPlanDetail() {
    const planId = getRequestedPlanId();
    try {
      const [detailRes, pubRes] = await Promise.all([
        fetch(`/api/public/projects/${encodeURIComponent(planId)}`, { cache: 'no-store' }),
        fetch('/api/public/bootstrap', { cache: 'no-store' }),
      ]);

      if (pubRes.ok) {
        const boot = await pubRes.json();
        if (Array.isArray(boot.plans) && boot.plans.length > 0) {
          global.SIDICAM.data.PLANS = boot.plans;
        }
        if (Array.isArray(boot.activePromotions)) {
          global.SIDICAM.data.ACTIVE_PROMOTIONS = boot.activePromotions;
        }
      }

      if (detailRes.ok) {
        detailData = await detailRes.json();
        activeMedia = null;
        render();
        return;
      }
    } catch (_) {
      // Fallback to static js/data.js if offline
    }

    // Fallback construction from centralized src/data/plansData.js
    const { PACK_PRICING_DEFAULTS, ENGINEERS_ONIGC, DEFAULT_PRICING } = global.SIDICAM.data;
    const fallbackPlan =
      global.SIDICAM.data.PLANS.find((p) => p.id === planId) || global.SIDICAM.data.PLANS[0];
    if (!fallbackPlan) {
      document.getElementById('planDetailRoot').innerHTML = `
        <div class="container" style="padding:60px 0;text-align:center;">
          <h2>Modèle introuvable</h2>
          <a href="index.html#catalogue" class="btn btn-primary" style="margin-top:12px;">Retour au catalogue</a>
        </div>
      `;
      return;
    }

    const seedProject =
      (global.SIDICAM_PLANS_DATA &&
        global.SIDICAM_PLANS_DATA.SEED_PROJECTS.find((sp) => sp.id === fallbackPlan.id)) ||
      null;

    detailData = {
      project: seedProject || {
        id: fallbackPlan.id,
        name: fallbackPlan.title.fr,
        typology: fallbackPlan.typology,
        style: 'Bioclimatique contemporain',
        surfaceHabitable: fallbackPlan.surface,
        surfaceAnnexe: 20,
        length: fallbackPlan.length,
        width: fallbackPlan.width,
        plotMinLength: fallbackPlan.length + 4,
        plotMinWidth: fallbackPlan.width + 4,
        bedrooms: fallbackPlan.bedrooms,
        suites: 1,
        bathrooms: 2,
        parking: 2,
        constructiveSystem: fallbackPlan.dominantMaterial.fr,
        bioclimaticOptions: ['ventilation', 'debords'],
        mainImage: fallbackPlan.image,
        gallery3d: [fallbackPlan.image],
        blueprintFiles: [],
        onigcValidated: Boolean(fallbackPlan.onigcValidated),
        onacValidated: Boolean(fallbackPlan.onacValidated),
        qrCodeId: fallbackPlan.qrCodeId || `SIDI-QR-2026-${fallbackPlan.id}`,
        priceFullPack: fallbackPlan.price,
        priceArchiOnly: Math.round((fallbackPlan.price * PACK_PRICING_DEFAULTS.archiOnlyRatio) / 250) * 250,
        priceCalcOnly: Math.round((fallbackPlan.price * PACK_PRICING_DEFAULTS.calcOnlyRatio) / 250) * 250,
        dqeQuantities: { cementBags: 210, steelKg: 1450, blocksCount: 4200, timberM3: 4.5 },
        flexOptions: {},
      },
      front: fallbackPlan,
      engineer: ENGINEERS_ONIGC[0],
      similar: global.SIDICAM.data.PLANS.filter((p) => p.id !== fallbackPlan.id).slice(0, 3),
      pricing: DEFAULT_PRICING,
      simulatorConfig: global.SIDICAM.data.SIMULATOR_CONFIG,
    };
    activeMedia = null;
    render();
  }

  function bindChrome() {
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        global.SIDICAM.i18n.setLang(btn.dataset.lang);
      });
    });

    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mainNav = document.getElementById('mainNav');
    if (mobileMenuBtn && mainNav) {
      mobileMenuBtn.addEventListener('click', () => mainNav.classList.toggle('is-open'));
    }

    document.getElementById('globalBackdrop')?.addEventListener('click', () => {
      global.SIDICAM.cart.closeDrawer();
    });

    document.getElementById('closeLightboxBtn')?.addEventListener('click', closeLightbox);
    document.getElementById('lightboxModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'lightboxModal') closeLightbox();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        global.SIDICAM.cart.closeDrawer();
        closeLightbox();
      }
    });
  }

  global.SIDICAM_ON_LANG_CHANGE = function () {
    render();
    global.SIDICAM.cart.render();
  };

  document.addEventListener('DOMContentLoaded', async () => {
    bindChrome();
    await loadPlanDetail();
    global.SIDICAM.cart.init();
  });

  global.SIDICAM = global.SIDICAM || {};
  global.SIDICAM.app = { showToast };
})(window);
