/**
 * SIDI-CAM — Couche Base de Données SQLite (node:sqlite natif)
 * Source de vérité unique pour le Front-Office et le Back-Office
 * Master Design SARL — Yaoundé, Cameroun
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const auth = require('./auth');
const pricingConfig = require('../src/config/pricing');
const materialsRatiosConfig = require('../materials-ratios');
const plansData = require('../src/data/plansData');

const {
  CURRENCY,
  DEFAULT_PRICING,
  computeSimulatorConfig,
  PACK_PRICING_DEFAULTS,
  enrichFcfaText,
} = pricingConfig;

const {
  DEFAULT_MAIN_IMAGE,
  DELIVERABLE_LABELS,
  CAO_FORMAT_OPTIONS,
  ORDER_STATUSES,
  LEAD_STATUSES,
  MUNICIPALITY_VERDICTS,
  STAFF_STATUSES,
  STAFF_ROLES,
  getStaffRoleMeta,
  ENGINEERS_ONIGC,
  SEED_PROJECTS,
  SEED_ORDERS,
  SEED_USERS,
  SEED_LEADS,
  deriveMaterialsTags,
  getValidationBadgeLabel,
  projectToFront,
} = plansData;

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = process.env.SIDICAM_DATA_DIR || path.join(ROOT_DIR, 'data');
const UPLOADS_ROOT = process.env.SIDICAM_UPLOADS_DIR || path.join(ROOT_DIR, 'uploads');
const UPLOADS_PUBLIC_DIR = path.join(UPLOADS_ROOT, 'public');
const UPLOADS_DELIVERABLES_DIR = path.join(UPLOADS_ROOT, 'deliverables');
const UPLOADS_PERMIS_DIR = path.join(UPLOADS_ROOT, 'permis');
const DB_PATH = process.env.SIDICAM_DB_PATH || path.join(DATA_DIR, 'sidicam.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_PUBLIC_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DELIVERABLES_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_PERMIS_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_en TEXT,
      typology TEXT NOT NULL DEFAULT 'Plain-pied',
      style TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'brouillon',
      badges_json TEXT NOT NULL DEFAULT '[]',
      surface_habitable REAL NOT NULL DEFAULT 100,
      surface_annexe REAL NOT NULL DEFAULT 0,
      length REAL NOT NULL DEFAULT 12,
      width REAL NOT NULL DEFAULT 10,
      plot_min_length REAL NOT NULL DEFAULT 16,
      plot_min_width REAL NOT NULL DEFAULT 14,
      bedrooms INTEGER NOT NULL DEFAULT 2,
      suites INTEGER NOT NULL DEFAULT 0,
      bathrooms INTEGER NOT NULL DEFAULT 1,
      parking INTEGER NOT NULL DEFAULT 1,
      roof_type TEXT DEFAULT '',
      constructive_system TEXT NOT NULL DEFAULT 'BTC',
      bioclimatic_options_json TEXT NOT NULL DEFAULT '[]',
      foundation_type TEXT DEFAULT '',
      main_image TEXT DEFAULT 'assets/plans/plan-mfoundi-btc.jpg',
      gallery3d_json TEXT NOT NULL DEFAULT '[]',
      blueprint_files_json TEXT NOT NULL DEFAULT '[]',
      deliverables_json TEXT NOT NULL DEFAULT '{}',
      onigc_validated INTEGER NOT NULL DEFAULT 0,
      engineer_id TEXT DEFAULT 'eng-1',
      norms_json TEXT NOT NULL DEFAULT '[]',
      qr_code_id TEXT DEFAULT '',
      price_full_pack INTEGER NOT NULL DEFAULT 95000,
      price_archi_only INTEGER NOT NULL DEFAULT 0,
      price_calc_only INTEGER NOT NULL DEFAULT 35000,
      dqe_quantities_json TEXT NOT NULL DEFAULT '{}',
      flex_options_json TEXT NOT NULL DEFAULT '{}',
      popular_rank INTEGER NOT NULL DEFAULT 99,
      front_meta_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      client TEXT NOT NULL,
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      city TEXT DEFAULT '',
      plan_id TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      flex_options_json TEXT NOT NULL DEFAULT '[]',
      note TEXT DEFAULT '',
      amount INTEGER NOT NULL DEFAULT 0,
      payment TEXT NOT NULL DEFAULT 'MTN MoMo',
      status TEXT NOT NULL DEFAULT 'Payé',
      engineer TEXT DEFAULT 'Ing. Jean-Marc Etoundi',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pricing_materials (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      price REAL NOT NULL,
      is_percent INTEGER NOT NULL DEFAULT 0,
      note TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS pricing_zones (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      coeff REAL NOT NULL DEFAULT 1.0,
      transport_note TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      plan TEXT NOT NULL,
      city TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Actif',
      orders_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS b2b_leads (
      id TEXT PRIMARY KEY,
      tier TEXT NOT NULL,
      name TEXT NOT NULL,
      organization TEXT DEFAULT '',
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      city TEXT DEFAULT '',
      message TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Nouveau',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS staff_accounts (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'engineer',
      engineer_id TEXT DEFAULT '',
      onigc_reg TEXT DEFAULT '',
      specialty TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      password_vault TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Actif',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (account_id) REFERENCES staff_accounts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      order_ids_json TEXT NOT NULL DEFAULT '[]',
      provider TEXT NOT NULL DEFAULT 'sandbox',
      channel TEXT NOT NULL DEFAULT 'mtn_momo',
      amount INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'XAF',
      customer_name TEXT DEFAULT '',
      customer_phone TEXT DEFAULT '',
      customer_email TEXT DEFAULT '',
      customer_city TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      provider_ref TEXT DEFAULT '',
      receipt_number TEXT DEFAULT '',
      paid_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS municipality_checks (
      id TEXT PRIMARY KEY,
      checked_at TEXT NOT NULL DEFAULT (datetime('now')),
      municipality TEXT NOT NULL DEFAULT 'Mairie de Yaoundé 5e',
      agent_id TEXT DEFAULT '',
      agent_name TEXT NOT NULL DEFAULT '',
      agent_role TEXT NOT NULL DEFAULT 'mairie',
      qr_code_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      project_name TEXT NOT NULL,
      order_id TEXT DEFAULT '',
      applicant_name TEXT DEFAULT '',
      permit_ref TEXT DEFAULT '',
      verdict TEXT NOT NULL DEFAULT 'Conforme',
      notes TEXT DEFAULT '',
      fingerprint TEXT DEFAULT '',
      onigc_validated INTEGER NOT NULL DEFAULT 0,
      onac_validated INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS notification_logs (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      event_type TEXT NOT NULL DEFAULT 'payment_confirmed',
      order_id TEXT DEFAULT '',
      payment_id TEXT DEFAULT '',
      channel TEXT NOT NULL,
      recipient TEXT NOT NULL,
      subject TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'simulated',
      provider TEXT DEFAULT '',
      detail TEXT DEFAULT '',
      wa_link TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS pricing_matrix (
      gamme TEXT NOT NULL,
      capacity_key TEXT NOT NULL,
      price INTEGER NOT NULL,
      duplex_bonus_percent INTEGER NOT NULL DEFAULT 18,
      PRIMARY KEY (gamme, capacity_key)
    );

    CREATE TABLE IF NOT EXISTS promo_calendar (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'global',
      start_month INTEGER NOT NULL,
      start_day INTEGER NOT NULL,
      end_month INTEGER NOT NULL,
      end_day INTEGER NOT NULL,
      suggested_code TEXT DEFAULT '',
      suggested_discount INTEGER NOT NULL DEFAULT 15,
      target_gamme TEXT NOT NULL DEFAULT 'all',
      description TEXT DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS promotions_actives (
      id TEXT PRIMARY KEY,
      nom_evenement TEXT NOT NULL,
      code_promo TEXT DEFAULT '',
      pourcentage_remise INTEGER NOT NULL,
      gamme_cible TEXT NOT NULL DEFAULT 'all',
      date_debut TEXT NOT NULL,
      date_fin TEXT NOT NULL,
      actif INTEGER NOT NULL DEFAULT 1,
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS materials_ratios (
      system_key TEXT PRIMARY KEY,
      ratios_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS dossiers_permis (
      id TEXT PRIMARY KEY,
      numero_dossier TEXT NOT NULL UNIQUE,
      projet_id TEXT DEFAULT '',
      order_id TEXT DEFAULT '',
      type_permis TEXT NOT NULL DEFAULT 'implanter',
      mairie_cible TEXT NOT NULL DEFAULT 'Mairie de Yaoundé 5',
      demandeur_nom TEXT NOT NULL DEFAULT '',
      demandeur_contact TEXT DEFAULT '',
      coordonnees_gps TEXT DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'a_completer',
      montant_estime_travaux INTEGER NOT NULL DEFAULT 0,
      taxe_estimee_1pct INTEGER NOT NULL DEFAULT 0,
      date_depot TEXT DEFAULT '',
      date_echeance_instruction TEXT DEFAULT '',
      date_limite_completude TEXT DEFAULT '',
      delai_completude_jours INTEGER NOT NULL DEFAULT 14,
      qr_code_token TEXT NOT NULL UNIQUE,
      pieces_json TEXT NOT NULL DEFAULT '[]',
      frais_dossier_details_json TEXT NOT NULL DEFAULT '{}',
      total_a_payer_mairie INTEGER NOT NULL DEFAULT 0,
      paiement_mairie_statut TEXT NOT NULL DEFAULT 'non_paye',
      notes TEXT DEFAULT '',
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mairie_accounts (
      id TEXT PRIMARY KEY,
      mairie_nom TEXT NOT NULL UNIQUE,
      banque_nom TEXT NOT NULL DEFAULT 'Trésor Public / CCA Bank',
      intitule_compte TEXT NOT NULL DEFAULT '',
      rib_iban TEXT NOT NULL DEFAULT '',
      code_guichet TEXT DEFAULT '',
      frais_timbre_fcfa INTEGER NOT NULL DEFAULT 3000,
      frais_visite_implanter_fcfa INTEGER NOT NULL DEFAULT 15000,
      frais_visite_batir_fcfa INTEGER NOT NULL DEFAULT 25000,
      actif INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS paiements_mairie (
      id TEXT PRIMARY KEY,
      dossier_id TEXT NOT NULL,
      numero_dossier TEXT NOT NULL,
      mairie_cible TEXT NOT NULL,
      beneficiaire_compte TEXT NOT NULL,
      beneficiaire_banque TEXT NOT NULL,
      beneficiaire_intitule TEXT NOT NULL,
      montant_fcfa INTEGER NOT NULL,
      canal TEXT NOT NULL DEFAULT 'bank',
      reference_bancaire TEXT DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'pending',
      quittance_token TEXT NOT NULL,
      paid_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe schema migration for dossiers_permis
  const permisCols = db.prepare('PRAGMA table_info(dossiers_permis)').all().map((c) => c.name);
  if (!permisCols.includes('order_id')) {
    db.exec("ALTER TABLE dossiers_permis ADD COLUMN order_id TEXT DEFAULT ''");
  }
  if (!permisCols.includes('date_limite_completude')) {
    db.exec("ALTER TABLE dossiers_permis ADD COLUMN date_limite_completude TEXT DEFAULT ''");
  }
  if (!permisCols.includes('delai_completude_jours')) {
    db.exec('ALTER TABLE dossiers_permis ADD COLUMN delai_completude_jours INTEGER NOT NULL DEFAULT 14');
  }
  if (!permisCols.includes('frais_dossier_details_json')) {
    db.exec("ALTER TABLE dossiers_permis ADD COLUMN frais_dossier_details_json TEXT NOT NULL DEFAULT '{}'");
  }
  if (!permisCols.includes('total_a_payer_mairie')) {
    db.exec('ALTER TABLE dossiers_permis ADD COLUMN total_a_payer_mairie INTEGER NOT NULL DEFAULT 0');
  }
  if (!permisCols.includes('paiement_mairie_statut')) {
    db.exec("ALTER TABLE dossiers_permis ADD COLUMN paiement_mairie_statut TEXT NOT NULL DEFAULT 'non_paye'");
  }

  // Seed default Mairie treasury accounts if empty
  const mairieCount = db.prepare('SELECT COUNT(*) AS c FROM mairie_accounts').get().c;
  if (mairieCount === 0) {
    const stmt = db.prepare(`
      INSERT INTO mairie_accounts (id, mairie_nom, banque_nom, intitule_compte, rib_iban, code_guichet, frais_timbre_fcfa, frais_visite_implanter_fcfa, frais_visite_batir_fcfa, actif)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    stmt.run('MAIRIE-YDE5', 'Mairie de Yaoundé 5', 'Trésor Public / CCA Bank Cameroun', 'Recette Municipale — Mairie de Yaoundé 5', 'CM21 10039 00005 00045128901 44', 'YDE5-REC', 3000, 15000, 25000);
    stmt.run('MAIRIE-CUY', 'Communauté Urbaine de Yaoundé', 'Trésor Public / Afriland First Bank', 'Recette Principale — Communauté Urbaine de Yaoundé', 'CM21 10005 00001 00192837401 18', 'CUY-REC', 3000, 15000, 25000);
  }

  // Safe schema migration for materials_ratios if created with older columns
  const mrCols = db.prepare('PRAGMA table_info(materials_ratios)').all().map((c) => c.name);
  if (!mrCols.includes('ratios_json')) {
    db.exec('DROP TABLE IF EXISTS materials_ratios; CREATE TABLE materials_ratios (system_key TEXT PRIMARY KEY, ratios_json TEXT NOT NULL DEFAULT \'{}\');');
  }

  // Safe schema migration for existing SQLite databases
  const staffCols = db.prepare('PRAGMA table_info(staff_accounts)').all().map((c) => c.name);
  if (!staffCols.includes('specialty')) {
    db.exec("ALTER TABLE staff_accounts ADD COLUMN specialty TEXT DEFAULT ''");
  }
  if (!staffCols.includes('password_vault')) {
    db.exec("ALTER TABLE staff_accounts ADD COLUMN password_vault TEXT DEFAULT ''");
  }
  const projectCols = db.prepare('PRAGMA table_info(projects)').all().map((c) => c.name);
  if (!projectCols.includes('price_archi_only')) {
    db.exec('ALTER TABLE projects ADD COLUMN price_archi_only INTEGER NOT NULL DEFAULT 0');
  }
}

function safeJson(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch (_) {
    return fallback;
  }
}

function rowToProject(row) {
  const frontMeta = safeJson(row.front_meta_json, {});
  return {
    id: row.id,
    name: row.name,
    nameEn: row.name_en || row.name,
    typology: row.typology,
    style: row.style || '',
    status: row.status,
    badges: safeJson(row.badges_json, []),
    surfaceHabitable: Number(row.surface_habitable) || 0,
    surfaceAnnexe: Number(row.surface_annexe) || 0,
    length: Number(row.length) || 0,
    width: Number(row.width) || 0,
    plotMinLength: Number(row.plot_min_length) || 0,
    plotMinWidth: Number(row.plot_min_width) || 0,
    bedrooms: Number(row.bedrooms) || 0,
    suites: Number(row.suites) || 0,
    bathrooms: Number(row.bathrooms) || 0,
    parking: Number(row.parking) || 0,
    roofType: row.roof_type || '',
    constructiveSystem: row.constructive_system || 'BTC',
    bioclimaticOptions: safeJson(row.bioclimatic_options_json, []),
    foundationType: row.foundation_type || '',
    mainImage: row.main_image || DEFAULT_MAIN_IMAGE,
    mainImagePosition: frontMeta.mainImagePosition || '50% 50%',
    gallery3d: safeJson(row.gallery3d_json, []),
    blueprintFiles: safeJson(row.blueprint_files_json, []),
    deliverables: safeJson(row.deliverables_json, { pdf: '', dwg: '', rsa: '', dqe: '' }),
    onigcValidated: Boolean(row.onigc_validated),
    onacValidated: Boolean(frontMeta.onacValidated),
    engineerId: row.engineer_id || 'eng-1',
    norms: safeJson(row.norms_json, []),
    qrCodeId: row.qr_code_id || '',
    priceFullPack: Number(row.price_full_pack) || 0,
    priceArchiOnly:
      Number(row.price_archi_only) ||
      pricingConfig.computeFormulaPrice({ priceFullPack: Number(row.price_full_pack) || 0 }, 'archi'),
    priceCalcOnly: Number(row.price_calc_only) || 0,
    dqeQuantities: safeJson(row.dqe_quantities_json, { cementBags: 0, steelKg: 0, blocksCount: 0, timberM3: 0 }),
    dqeSource: frontMeta.dqeSource || 'manual',
    flexOptions: safeJson(row.flex_options_json, {}),
    popularRank: Number(row.popular_rank) || 99,
    gamme: frontMeta.gamme || pricingConfig.classifyPlanGamme({
      typology: row.typology,
      priceFullPack: Number(row.price_full_pack) || 0,
    }),
    frontMeta,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function upsertProject(proj) {
  const existing = db.prepare('SELECT id, front_meta_json, popular_rank FROM projects WHERE id = ?').get(proj.id);
  const mergedFrontMeta = Object.assign(
    {},
    existing ? safeJson(existing.front_meta_json, {}) : {},
    proj.frontMeta || {}
  );
  if (typeof proj.mainImagePosition === 'string' && proj.mainImagePosition.trim()) {
    mergedFrontMeta.mainImagePosition = proj.mainImagePosition.trim();
  }
  if (typeof proj.onacValidated === 'boolean') {
    mergedFrontMeta.onacValidated = proj.onacValidated;
  }
  if (typeof proj.gamme === 'string' && ['economique', 'standard', 'luxe'].includes(proj.gamme)) {
    mergedFrontMeta.gamme = proj.gamme;
  }
  if (typeof proj.dqeSource === 'string' && ['ratio_auto', 'dqe_ai', 'manual'].includes(proj.dqeSource)) {
    mergedFrontMeta.dqeSource = proj.dqeSource;
  }
  // Keep dominantMaterial synced if user changed constructiveSystem in admin
  if (existing && proj.constructiveSystem && !proj.frontMeta) {
    mergedFrontMeta.dominantMaterial = { fr: proj.constructiveSystem, en: proj.constructiveSystem };
    mergedFrontMeta.materials = deriveMaterialsTags(proj);
  }

  const stmt = db.prepare(`
    INSERT INTO projects (
      id, name, name_en, typology, style, status, badges_json,
      surface_habitable, surface_annexe, length, width, plot_min_length, plot_min_width,
      bedrooms, suites, bathrooms, parking, roof_type, constructive_system,
      bioclimatic_options_json, foundation_type, main_image, gallery3d_json,
      blueprint_files_json, deliverables_json, onigc_validated, engineer_id,
      norms_json, qr_code_id, price_full_pack, price_archi_only, price_calc_only,
      dqe_quantities_json, flex_options_json, popular_rank, front_meta_json, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, datetime('now')
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      name_en = excluded.name_en,
      typology = excluded.typology,
      style = excluded.style,
      status = excluded.status,
      badges_json = excluded.badges_json,
      surface_habitable = excluded.surface_habitable,
      surface_annexe = excluded.surface_annexe,
      length = excluded.length,
      width = excluded.width,
      plot_min_length = excluded.plot_min_length,
      plot_min_width = excluded.plot_min_width,
      bedrooms = excluded.bedrooms,
      suites = excluded.suites,
      bathrooms = excluded.bathrooms,
      parking = excluded.parking,
      roof_type = excluded.roof_type,
      constructive_system = excluded.constructive_system,
      bioclimatic_options_json = excluded.bioclimatic_options_json,
      foundation_type = excluded.foundation_type,
      main_image = excluded.main_image,
      gallery3d_json = excluded.gallery3d_json,
      blueprint_files_json = excluded.blueprint_files_json,
      deliverables_json = excluded.deliverables_json,
      onigc_validated = excluded.onigc_validated,
      engineer_id = excluded.engineer_id,
      norms_json = excluded.norms_json,
      qr_code_id = excluded.qr_code_id,
      price_full_pack = excluded.price_full_pack,
      price_archi_only = excluded.price_archi_only,
      price_calc_only = excluded.price_calc_only,
      dqe_quantities_json = excluded.dqe_quantities_json,
      flex_options_json = excluded.flex_options_json,
      popular_rank = excluded.popular_rank,
      front_meta_json = excluded.front_meta_json,
      updated_at = datetime('now')
  `);

  const resolvedFullPack = Number(proj.priceFullPack) || PACK_PRICING_DEFAULTS.defaultFullPack;
  const resolvedArchiOnly =
    Number(proj.priceArchiOnly) > 0
      ? Number(proj.priceArchiOnly)
      : pricingConfig.computeFormulaPrice({ priceFullPack: resolvedFullPack }, 'archi');

  stmt.run(
    String(proj.id).trim(),
    String(proj.name || 'Projet sans nom').trim(),
    String(proj.nameEn || proj.name || 'Unnamed Project').trim(),
    proj.typology || 'Plain-pied',
    proj.style || '',
    proj.status === 'publie' ? 'publie' : 'brouillon',
    JSON.stringify(Array.isArray(proj.badges) ? proj.badges : []),
    Number(proj.surfaceHabitable) || 0,
    Number(proj.surfaceAnnexe) || 0,
    Number(proj.length) || 0,
    Number(proj.width) || 0,
    Number(proj.plotMinLength) || 0,
    Number(proj.plotMinWidth) || 0,
    Number(proj.bedrooms) || 0,
    Number(proj.suites) || 0,
    Number(proj.bathrooms) || 0,
    Number(proj.parking) || 0,
    proj.roofType || '',
    proj.constructiveSystem || 'BTC',
    JSON.stringify(Array.isArray(proj.bioclimaticOptions) ? proj.bioclimaticOptions : []),
    proj.foundationType || '',
    proj.mainImage || DEFAULT_MAIN_IMAGE,
    JSON.stringify(Array.isArray(proj.gallery3d) ? proj.gallery3d : []),
    JSON.stringify(Array.isArray(proj.blueprintFiles) ? proj.blueprintFiles : []),
    JSON.stringify(proj.deliverables || { pdf: '', dwg: '', rsa: '', dqe: '' }),
    proj.onigcValidated ? 1 : 0,
    proj.engineerId || 'eng-1',
    JSON.stringify(Array.isArray(proj.norms) ? proj.norms : []),
    proj.qrCodeId || `SIDI-QR-2026-${Date.now().toString().slice(-4)}`,
    resolvedFullPack,
    resolvedArchiOnly,
    Number(proj.priceCalcOnly) || PACK_PRICING_DEFAULTS.defaultCalcOnly,
    JSON.stringify(proj.dqeQuantities || { cementBags: 0, steelKg: 0, blocksCount: 0, timberM3: 0 }),
    JSON.stringify(proj.flexOptions || {}),
    Number(proj.popularRank) || (existing ? Number(existing.popular_rank) : 50),
    JSON.stringify(mergedFrontMeta)
  );

  return getProjectById(proj.id);
}

function getAllProjects() {
  return db
    .prepare('SELECT * FROM projects ORDER BY popular_rank ASC, updated_at DESC')
    .all()
    .map(rowToProject);
}

function getPublishedFrontProjects() {
  return db
    .prepare("SELECT * FROM projects WHERE status = 'publie' ORDER BY popular_rank ASC, updated_at DESC")
    .all()
    .map(rowToProject)
    .map(projectToFront);
}

function getPublicProjectDetail(id) {
  const proj = getProjectById(id);
  if (!proj) return null;
  const front = projectToFront(proj);
  const validators = getAllValidators();
  const engineer = validators.find((e) => e.id === proj.engineerId) || validators[0];
  const allPublished = getPublishedFrontProjects();
  const similar = allPublished
    .filter((p) => p.id !== proj.id)
    .sort((a, b) => {
      const aSame = a.typology === front.typology ? 0 : 1;
      const bSame = b.typology === front.typology ? 0 : 1;
      if (aSame !== bSame) return aSame - bSame;
      return Math.abs(a.surface - front.surface) - Math.abs(b.surface - front.surface);
    })
    .slice(0, 3);

  return {
    project: proj,
    front,
    engineer,
    similar,
  };
}

function getProjectById(id) {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  return row ? rowToProject(row) : null;
}

/**
 * Vérificateur Mairie & Reçus (public) : authentifie un dossier par Code QR (SIDI-QR-...),
 * référence modèle (MD-...), référence commande (CMD-...) ou N° de reçu (REC-... / PAY-...).
 */
function verifyCertificateByCode(rawCode, rawOrderRef, rawReceiptRef) {
  const query = String(rawCode || '').trim();
  const explicitOrder = String(rawOrderRef || '').trim();
  const explicitReceipt = String(rawReceiptRef || '').trim();
  if (!query && !explicitOrder && !explicitReceipt) return null;

  let orderRow = null;
  let projRow = null;
  let paymentRow = null;

  if (explicitReceipt) {
    paymentRow = db
      .prepare('SELECT * FROM payments WHERE LOWER(receipt_number) = LOWER(?) OR LOWER(id) = LOWER(?)')
      .get(explicitReceipt, explicitReceipt);
  }

  if (explicitOrder) {
    orderRow = db
      .prepare('SELECT * FROM orders WHERE LOWER(id) = LOWER(?)')
      .get(explicitOrder);
  }

  if (query) {
    projRow = db
      .prepare('SELECT * FROM projects WHERE LOWER(qr_code_id) = LOWER(?) OR LOWER(id) = LOWER(?)')
      .get(query, query);

    if (!projRow && !orderRow) {
      orderRow = db
        .prepare('SELECT * FROM orders WHERE LOWER(id) = LOWER(?)')
        .get(query);
    }

    if (!projRow && !orderRow && !paymentRow) {
      paymentRow = db
        .prepare('SELECT * FROM payments WHERE LOWER(receipt_number) = LOWER(?) OR LOWER(id) = LOWER(?)')
        .get(query, query);
    }
  }

  if (paymentRow && !orderRow) {
    const pOrderIds = safeJson(paymentRow.order_ids_json, []);
    if (Array.isArray(pOrderIds) && pOrderIds.length > 0) {
      orderRow = db
        .prepare('SELECT * FROM orders WHERE LOWER(id) = LOWER(?)')
        .get(pOrderIds[0]);
    }
  }

  if (!projRow && orderRow && orderRow.plan_id) {
    projRow = db
      .prepare('SELECT * FROM projects WHERE LOWER(id) = LOWER(?)')
      .get(orderRow.plan_id);
  }

  if (!projRow) return null;

  const proj = rowToProject(projRow);
  const order = orderRow ? rowToOrder(orderRow) : null;
  // Si une commande explicite a été passée mais ne correspond pas au projet, on ignore son rattachement
  const linkedOrder =
    order && (!order.planId || order.planId.toLowerCase() === proj.id.toLowerCase())
      ? order
      : null;

  if (!paymentRow && linkedOrder) {
    const candidates = db
      .prepare("SELECT * FROM payments WHERE status = 'paid' ORDER BY paid_at DESC, created_at DESC")
      .all();
    paymentRow =
      candidates.find((p) => {
        const ids = safeJson(p.order_ids_json, []);
        return Array.isArray(ids) && ids.some((oid) => String(oid).toLowerCase() === linkedOrder.id.toLowerCase());
      }) || null;
  }

  const linkedPayment = paymentRow && paymentRow.status === 'paid' ? rowToPayment(paymentRow) : null;

  const validators = getAllValidators();
  const engineer = validators.find((e) => e.id === proj.engineerId) || validators[0];
  const isCertified = Boolean(proj.onigcValidated || proj.onacValidated);
  const badgeLabel = getValidationBadgeLabel(proj, 'fr');

  const sealSeed = [
    proj.qrCodeId,
    proj.id,
    engineer.reg,
    proj.onigcValidated ? 'ONIGC' : 'NO-ONIGC',
    proj.onacValidated ? 'ONAC' : 'NO-ONAC',
    linkedOrder ? linkedOrder.id : 'MODEL',
    linkedPayment ? linkedPayment.receiptNumber || linkedPayment.id : '',
  ]
    .filter(Boolean)
    .join('|');
  const digest = crypto.createHash('sha256').update(sealSeed).digest('hex').toUpperCase();
  const fingerprint = `MD-${digest.slice(0, 4)}-${digest.slice(4, 8)}-${digest.slice(8, 12)}`;

  const deliverablesSummary = Object.keys(DELIVERABLE_LABELS)
    .filter((k) => proj.deliverables && proj.deliverables[k])
    .map((k) => ({
      key: k,
      label: DELIVERABLE_LABELS[k],
      present: true,
    }));

  const municipalityAudit = getMunicipalityAuditSummary(
    proj.qrCodeId,
    linkedOrder ? linkedOrder.id : ''
  );

  return {
    verified: true,
    status: isCertified ? 'CERTIFIED' : 'PENDING_VALIDATION',
    qrCodeId: proj.qrCodeId,
    fingerprint,
    checkedAt: new Date().toISOString(),
    municipalityAudit,
    project: {
      id: proj.id,
      name: proj.name,
      nameEn: proj.nameEn || proj.name,
      typology: proj.typology,
      style: proj.style,
      status: proj.status,
      surfaceHabitable: proj.surfaceHabitable,
      surfaceAnnexe: proj.surfaceAnnexe,
      length: proj.length,
      width: proj.width,
      plotMinLength: proj.plotMinLength,
      plotMinWidth: proj.plotMinWidth,
      bedrooms: proj.bedrooms,
      suites: proj.suites,
      bathrooms: proj.bathrooms,
      parking: proj.parking,
      roofType: proj.roofType,
      constructiveSystem: proj.constructiveSystem,
      foundationType: proj.foundationType,
      norms: proj.norms || [],
      mainImage: proj.mainImage,
      mainImagePosition: proj.mainImagePosition || '50% 50%',
      priceFullPack: proj.priceFullPack,
      deliverablesSummary,
    },
    validations: {
      onigcValidated: Boolean(proj.onigcValidated),
      onacValidated: Boolean(proj.onacValidated),
      badgeLabel,
      engineer: {
        id: engineer.id,
        name: engineer.name,
        reg: engineer.reg,
        specialty: engineer.specialty,
      },
    },
    order: linkedOrder
      ? {
          id: linkedOrder.id,
          date: linkedOrder.date,
          client: linkedOrder.client,
          city: linkedOrder.city,
          status: linkedOrder.status,
          flexOptions: (linkedOrder.flexOptions || []).map((opt) => enrichFcfaText(opt)),
        }
      : null,
    receipt: linkedPayment
      ? {
          receiptNumber: linkedPayment.receiptNumber || linkedPayment.id,
          paymentId: linkedPayment.id,
          amount: linkedPayment.amount,
          currency: linkedPayment.currency,
          channel: linkedPayment.channel,
          channelLabel:
            (pricingConfig.CHANNEL_LABELS && pricingConfig.CHANNEL_LABELS[linkedPayment.channel]) ||
            linkedPayment.channel,
          status: linkedPayment.status,
          paidAt: linkedPayment.paidAt,
          customerName: linkedPayment.customerName,
          customerCity: linkedPayment.customerCity,
          providerRef: linkedPayment.providerRef,
        }
      : null,
  };
}

function deleteProject(id) {
  const res = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  return res.changes > 0;
}

/* ==================== JOURNAL D'AUDIT CONTRÔLES MAIRIE ==================== */

function rowToMunicipalityCheck(row) {
  if (!row) return null;
  return {
    id: row.id,
    checkedAt: row.checked_at,
    municipality: row.municipality || 'Mairie de Yaoundé 5e',
    agentId: row.agent_id || '',
    agentName: row.agent_name || '',
    agentRole: row.agent_role || 'mairie',
    qrCodeId: row.qr_code_id,
    projectId: row.project_id,
    projectName: row.project_name,
    orderId: row.order_id || '',
    applicantName: row.applicant_name || '',
    permitRef: row.permit_ref || '',
    verdict: row.verdict || 'Conforme',
    notes: row.notes || '',
    fingerprint: row.fingerprint || '',
    onigcValidated: Boolean(row.onigc_validated),
    onacValidated: Boolean(row.onac_validated),
  };
}

function getAllMunicipalityChecks() {
  return db
    .prepare('SELECT * FROM municipality_checks ORDER BY checked_at DESC, id DESC')
    .all()
    .map(rowToMunicipalityCheck);
}

function getMunicipalityAuditSummary(qrCodeId, orderId) {
  const cleanQr = String(qrCodeId || '').trim();
  const cleanOrder = String(orderId || '').trim();

  const matchingRows = cleanOrder
    ? db
        .prepare(
          'SELECT * FROM municipality_checks WHERE LOWER(order_id) = LOWER(?) OR LOWER(qr_code_id) = LOWER(?) ORDER BY checked_at DESC, id DESC'
        )
        .all(cleanOrder, cleanQr)
    : db
        .prepare(
          'SELECT * FROM municipality_checks WHERE LOWER(qr_code_id) = LOWER(?) ORDER BY checked_at DESC, id DESC'
        )
        .all(cleanQr);

  const checks = matchingRows.map(rowToMunicipalityCheck);
  const orderChecks = cleanOrder
    ? checks.filter((c) => c.orderId.toLowerCase() === cleanOrder.toLowerCase())
    : [];

  const distinctPermits = Array.from(
    new Set(
      orderChecks
        .map((c) => String(c.permitRef || '').trim().toUpperCase())
        .filter(Boolean)
    )
  );
  const distinctApplicants = Array.from(
    new Set(
      orderChecks
        .map((c) => String(c.applicantName || '').trim().toLowerCase())
        .filter(Boolean)
    )
  );

  const duplicateOrderWarning =
    Boolean(cleanOrder) && (distinctPermits.length > 1 || distinctApplicants.length > 1);

  return {
    totalChecks: checks.length,
    orderChecksCount: orderChecks.length,
    distinctPermits,
    duplicateOrderWarning,
    lastCheck: checks[0]
      ? {
          id: checks[0].id,
          checkedAt: checks[0].checkedAt,
          municipality: checks[0].municipality,
          verdict: checks[0].verdict,
          permitRef: checks[0].permitRef,
        }
      : null,
  };
}

function createMunicipalityCheck(payload, staffAccount) {
  const code = String(payload.code || payload.qrCodeId || payload.projectId || '').trim();
  const orderRef = String(payload.orderId || '').trim();
  const verified = verifyCertificateByCode(code, orderRef);
  if (!verified) return null;

  const verdict = MUNICIPALITY_VERDICTS.includes(payload.verdict)
    ? payload.verdict
    : MUNICIPALITY_VERDICTS[0];
  const municipality =
    String(payload.municipality || (staffAccount && staffAccount.onigcReg) || 'Mairie de Yaoundé 5e').trim() ||
    'Mairie de Yaoundé 5e';
  const permitRef = String(payload.permitRef || '').trim();
  const applicantName = String(
    payload.applicantName || (verified.order && verified.order.client) || ''
  ).trim();
  const notes = String(payload.notes || '').trim();
  const yyyy = new Date().getFullYear();
  const id = `CHK-${yyyy}-${Math.floor(1000 + Math.random() * 9000)}${Date.now().toString().slice(-2)}`;
  const checkedAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO municipality_checks (
      id, checked_at, municipality, agent_id, agent_name, agent_role,
      qr_code_id, project_id, project_name, order_id, applicant_name,
      permit_ref, verdict, notes, fingerprint, onigc_validated, onac_validated
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    checkedAt,
    municipality,
    (staffAccount && staffAccount.id) || '',
    (staffAccount && staffAccount.name) || 'Agent Mairie',
    (staffAccount && staffAccount.role) || 'mairie',
    verified.qrCodeId,
    verified.project.id,
    verified.project.name,
    (verified.order && verified.order.id) || orderRef,
    applicantName,
    permitRef,
    verdict,
    notes,
    verified.fingerprint,
    verified.validations.onigcValidated ? 1 : 0,
    verified.validations.onacValidated ? 1 : 0
  );

  const saved = rowToMunicipalityCheck(
    db.prepare('SELECT * FROM municipality_checks WHERE id = ?').get(id)
  );
  const auditSummary = getMunicipalityAuditSummary(saved.qrCodeId, saved.orderId);
  return { check: saved, auditSummary };
}

function csvCell(val) {
  const s = String(val == null ? '' : val).replace(/"/g, '""');
  return `"${s}"`;
}

function exportMunicipalityChecksCsv() {
  const rows = getAllMunicipalityChecks();
  const header = [
    'ID Contrôle',
    'Date / Heure (UTC)',
    'Mairie / Collectivité',
    'Agent contrôleur',
    'N° Dossier Permis',
    'Code QR',
    'Réf. Plan',
    'Nom du Plan',
    'Réf. Commande',
    'Maître d’ouvrage',
    'validation ONIGC',
    'validation ONAC',
    'Verdict',
    'Empreinte SHA-256',
    'Observations',
  ];
  const lines = [header.map(csvCell).join(';')];
  rows.forEach((r) => {
    lines.push(
      [
        r.id,
        r.checkedAt,
        r.municipality,
        r.agentName,
        r.permitRef,
        r.qrCodeId,
        r.projectId,
        r.projectName,
        r.orderId,
        r.applicantName,
        r.onigcValidated ? 'Oui' : 'Non',
        r.onacValidated ? 'Oui' : 'Non',
        r.verdict,
        r.fingerprint,
        r.notes,
      ]
        .map(csvCell)
        .join(';')
    );
  });
  return '\uFEFF' + lines.join('\r\n');
}

function rowToOrder(row) {
  return {
    id: row.id,
    date: row.date,
    client: row.client,
    email: row.email || '',
    phone: row.phone || '',
    city: row.city || '',
    planId: row.plan_id,
    planName: row.plan_name,
    flexOptions: safeJson(row.flex_options_json, []),
    note: row.note || '',
    amount: Number(row.amount) || 0,
    payment: row.payment || 'MTN MoMo',
    status: row.status || 'Payé',
    engineer: row.engineer || 'Ing. Jean-Marc Etoundi',
    createdAt: row.created_at,
  };
}

function getAllOrders() {
  return db.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC').all().map(rowToOrder);
}

function getOrderById(id) {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  return row ? rowToOrder(row) : null;
}

/* ==================== JOURNAL NOTIFICATIONS (EMAIL / WHATSAPP) ==================== */

function rowToNotificationLog(row) {
  if (!row) return null;
  return {
    id: row.id,
    createdAt: row.created_at,
    eventType: row.event_type || 'payment_confirmed',
    orderId: row.order_id || '',
    paymentId: row.payment_id || '',
    channel: row.channel,
    recipient: row.recipient,
    subject: row.subject || '',
    status: row.status || 'simulated',
    provider: row.provider || '',
    detail: row.detail || '',
    waLink: row.wa_link || '',
  };
}

function recordNotificationLog(entry) {
  const yyyy = new Date().getFullYear();
  const id = `NTF-${yyyy}-${Math.floor(1000 + Math.random() * 9000)}${Date.now().toString().slice(-3)}`;
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO notification_logs (
      id, created_at, event_type, order_id, payment_id,
      channel, recipient, subject, status, provider, detail, wa_link
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    createdAt,
    String(entry.eventType || 'payment_confirmed'),
    String(entry.orderId || ''),
    String(entry.paymentId || ''),
    String(entry.channel || 'email'),
    String(entry.recipient || ''),
    String(entry.subject || ''),
    String(entry.status || 'simulated'),
    String(entry.provider || ''),
    String(entry.detail || ''),
    String(entry.waLink || '')
  );
  return rowToNotificationLog(db.prepare('SELECT * FROM notification_logs WHERE id = ?').get(id));
}

function getAllNotificationLogs() {
  return db
    .prepare('SELECT * FROM notification_logs ORDER BY created_at DESC, id DESC LIMIT 200')
    .all()
    .map(rowToNotificationLog);
}

function getNotificationsForPayment(paymentId) {
  if (!paymentId) return [];
  return db
    .prepare('SELECT * FROM notification_logs WHERE payment_id = ? ORDER BY created_at DESC, id DESC')
    .all(paymentId)
    .map(rowToNotificationLog);
}

function getNotificationsForOrder(orderId) {
  if (!orderId) return [];
  return db
    .prepare('SELECT * FROM notification_logs WHERE order_id = ? ORDER BY created_at DESC, id DESC')
    .all(orderId)
    .map(rowToNotificationLog);
}

function createOrder(payload) {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const dateStr = payload.date || `${dd}/${mm}/${yyyy}`;
  const id = payload.id || `CMD-${yyyy}-${Math.floor(100 + Math.random() * 900)}${Date.now().toString().slice(-2)}`;

  const proj = payload.planId ? getProjectById(payload.planId) : null;
  const validators = getAllValidators();
  const eng = proj ? validators.find((e) => e.id === proj.engineerId) : validators[0];
  const flexArr = Array.isArray(payload.flexOptions) ? payload.flexOptions : [];
  const defaultStatus = payload.status || (flexArr.length > 0 ? 'En modification' : 'Payé');

  db.prepare(`
    INSERT INTO orders (
      id, date, client, email, phone, city, plan_id, plan_name,
      flex_options_json, note, amount, payment, status, engineer
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    dateStr,
    String(payload.client || 'Client SIDI-CAM').trim(),
    String(payload.email || '').trim(),
    String(payload.phone || '').trim(),
    String(payload.city || 'Yaoundé').trim(),
    String(payload.planId || 'CUSTOM'),
    String(payload.planName || (proj ? proj.name : payload.planId || 'Dossier SIDI-CAM')),
    JSON.stringify(flexArr),
    String(payload.note || '').trim(),
    Number(payload.amount) || 0,
    String(payload.payment || 'MTN MoMo'),
    defaultStatus,
    payload.engineer || (eng ? eng.name : ENGINEERS_ONIGC[0].name)
  );

  return rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id));
}

function updateOrderStatus(id, status) {
  if (!ORDER_STATUSES.includes(status)) return null;
  const res = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
  if (res.changes === 0) return null;
  return rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id));
}

/* ==================== PAYMENTS & FCFA RECEIPTS ==================== */

function rowToPayment(row) {
  if (!row) return null;
  return {
    id: row.id,
    orderIds: safeJson(row.order_ids_json, []),
    provider: row.provider,
    channel: row.channel,
    amount: Number(row.amount) || 0,
    currency: row.currency || CURRENCY.primaryIso,
    customerName: row.customer_name || '',
    customerPhone: row.customer_phone || '',
    customerEmail: row.customer_email || '',
    customerCity: row.customer_city || '',
    status: row.status,
    providerRef: row.provider_ref || '',
    receiptNumber: row.receipt_number || '',
    paidAt: row.paid_at || '',
    createdAt: row.created_at,
  };
}

function createPaymentRecord(payload) {
  const yyyy = new Date().getFullYear();
  const id = `PAY-${yyyy}-${Math.floor(1000 + Math.random() * 9000)}${Date.now().toString().slice(-3)}`;
  db.prepare(`
    INSERT INTO payments (
      id, order_ids_json, provider, channel, amount, currency,
      customer_name, customer_phone, customer_email, customer_city,
      status, provider_ref
    ) VALUES (?, ?, ?, ?, ?, 'XAF', ?, ?, ?, ?, 'pending', ?)
  `).run(
    id,
    JSON.stringify(Array.isArray(payload.orderIds) ? payload.orderIds : []),
    String(payload.provider || 'sandbox'),
    String(payload.channel || 'mtn_momo'),
    Number(payload.amount) || 0,
    String(payload.customerName || '').trim(),
    String(payload.customerPhone || '').trim(),
    String(payload.customerEmail || '').trim(),
    String(payload.customerCity || 'Yaoundé').trim(),
    String(payload.providerRef || '')
  );
  return getPaymentById(id);
}

function updatePaymentProviderRef(id, provider, providerRef) {
  db.prepare('UPDATE payments SET provider = ?, provider_ref = ? WHERE id = ?').run(
    String(provider || 'sandbox'),
    String(providerRef || ''),
    id
  );
  return getPaymentById(id);
}

function getPaymentById(id) {
  const row = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
  if (!row) return null;
  const payment = rowToPayment(row);
  payment.orders = payment.orderIds
    .map((oid) => db.prepare('SELECT * FROM orders WHERE id = ?').get(oid))
    .filter(Boolean)
    .map((oRow) => {
      const order = rowToOrder(oRow);
      if (payment.status === 'paid') {
        const proj = order.planId ? getProjectById(order.planId) : null;
        order.qrCodeId = proj ? proj.qrCodeId : '';
        order.deliverables = buildSignedDeliverablesForOrder(order, proj);
      }
      return order;
    });
  return payment;
}

function getAllPayments() {
  return db
    .prepare('SELECT * FROM payments ORDER BY created_at DESC')
    .all()
    .map(rowToPayment);
}

/**
 * Traitement idempotent d'un événement webhook de paiement (paid / failed / cancelled).
 */
function applyPaymentWebhook(paymentId, outcome, meta) {
  const existing = getPaymentById(paymentId);
  if (!existing) return null;

  // Idempotence: if already paid, do not re-transition or regenerate receipt
  if (existing.status === 'paid') {
    return existing;
  }

  const normalized = String(outcome || '').toLowerCase();
  const channelLabel = (meta && meta.channelLabel) || null;
  const channelCode = (meta && meta.channel) || existing.channel;

  if (normalized === 'paid' || normalized === 'complete' || normalized === 'success') {
    const yyyy = new Date().getFullYear();
    const receiptNumber = `REC-${yyyy}-${Math.floor(10000 + Math.random() * 90000)}`;
    const paidAt = new Date().toISOString();

    const nextProviderRef = (meta && meta.providerRef) || existing.providerRef || '';
    db.prepare(
      'UPDATE payments SET status = ?, channel = ?, receipt_number = ?, paid_at = ?, provider_ref = ? WHERE id = ?'
    ).run('paid', channelCode, receiptNumber, paidAt, nextProviderRef, paymentId);

    // Transition all linked orders from 'En attente de paiement' to 'En modification' (if FlexPlan) or 'Payé'
    existing.orders.forEach((order) => {
      const nextStatus =
        Array.isArray(order.flexOptions) && order.flexOptions.length > 0
          ? 'En modification'
          : 'Payé';
      if (channelLabel) {
        db.prepare('UPDATE orders SET status = ?, payment = ? WHERE id = ?').run(
          nextStatus,
          channelLabel,
          order.id
        );
      } else {
        db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(nextStatus, order.id);
      }
    });

    return getPaymentById(paymentId);
  }

  const finalStatus = normalized === 'cancelled' ? 'cancelled' : 'failed';
  db.prepare('UPDATE payments SET status = ? WHERE id = ?').run(finalStatus, paymentId);
  if (finalStatus === 'cancelled') {
    existing.orders.forEach((order) => {
      if (order.status === 'En attente de paiement') {
        db.prepare('UPDATE orders SET status = ? WHERE id = ?').run('Annulé', order.id);
      }
    });
  }
  return getPaymentById(paymentId);
}

function getPricing() {
  const materials = db
    .prepare('SELECT * FROM pricing_materials ORDER BY sort_order ASC')
    .all()
    .map((m) => ({
      id: m.id,
      name: m.name,
      unit: m.unit,
      price: Number(m.price),
      isPercent: Boolean(m.is_percent),
      note: m.note || '',
    }));

  const zones = db
    .prepare('SELECT * FROM pricing_zones ORDER BY sort_order ASC')
    .all()
    .map((z) => ({
      id: z.id,
      name: z.name,
      coeff: Number(z.coeff),
      transportNote: z.transport_note || '',
    }));

  return { materials, zones };
}

function savePricing(pricing) {
  const matStmt = db.prepare('UPDATE pricing_materials SET price = ? WHERE id = ?');
  if (Array.isArray(pricing.materials)) {
    for (const m of pricing.materials) {
      matStmt.run(Number(m.price) || 0, m.id);
    }
  }
  const zoneStmt = db.prepare('UPDATE pricing_zones SET coeff = ? WHERE id = ?');
  if (Array.isArray(pricing.zones)) {
    for (const z of pricing.zones) {
      zoneStmt.run(Number(z.coeff) || 1, z.id);
    }
  }
  return getPricing();
}

function resetPricing() {
  db.exec('DELETE FROM pricing_materials; DELETE FROM pricing_zones;');
  const matStmt = db.prepare(
    'INSERT INTO pricing_materials (id, name, unit, price, is_percent, note, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  DEFAULT_PRICING.materials.forEach((m, i) => {
    matStmt.run(m.id, m.name, m.unit, m.price, m.isPercent ? 1 : 0, m.note, i);
  });
  const zoneStmt = db.prepare(
    'INSERT INTO pricing_zones (id, name, coeff, transport_note, sort_order) VALUES (?, ?, ?, ?, ?)'
  );
  DEFAULT_PRICING.zones.forEach((z, i) => {
    zoneStmt.run(z.id, z.name, z.coeff, z.transportNote, i);
  });
  return getPricing();
}

function getAllUsers() {
  return db.prepare('SELECT * FROM users ORDER BY id ASC').all().map((u) => ({
    id: u.id,
    name: u.name,
    role: u.role,
    plan: u.plan,
    city: u.city || '',
    status: u.status,
    ordersCount: Number(u.orders_count) || 0,
  }));
}

function toggleUserStatus(id) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!row) return null;
  const nextStatus = row.status === 'Actif' ? 'Suspendu' : 'Actif';
  db.prepare('UPDATE users SET status = ? WHERE id = ?').run(nextStatus, id);
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    plan: row.plan,
    city: row.city || '',
    status: nextStatus,
    ordersCount: Number(row.orders_count) || 0,
  };
}

function getAllLeads() {
  return db.prepare('SELECT * FROM b2b_leads ORDER BY created_at DESC').all().map((l) => ({
    id: l.id,
    tier: l.tier,
    name: l.name,
    organization: l.organization || '',
    email: l.email || '',
    phone: l.phone || '',
    city: l.city || '',
    message: l.message || '',
    status: l.status || 'Nouveau',
    createdAt: l.created_at,
  }));
}

function createLead(payload) {
  const id = `LEAD-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
  db.prepare(`
    INSERT INTO b2b_leads (id, tier, name, organization, email, phone, city, message, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Nouveau')
  `).run(
    id,
    String(payload.tier || 'Offre Pro / B2B').trim(),
    String(payload.name || '').trim(),
    String(payload.organization || '').trim(),
    String(payload.email || '').trim(),
    String(payload.phone || '').trim(),
    String(payload.city || '').trim(),
    String(payload.message || '').trim()
  );
  return getAllLeads().find((l) => l.id === id);
}

function updateLeadStatus(id, status) {
  if (!LEAD_STATUSES.includes(status)) return null;
  const res = db.prepare('UPDATE b2b_leads SET status = ? WHERE id = ?').run(status, id);
  if (res.changes === 0) return null;
  return getAllLeads().find((l) => l.id === id);
}

/* ==================== AUTH, SESSIONS, STAFF ACCOUNTS & CLIENT TRACKING ==================== */

const VALID_STAFF_ROLE_IDS = STAFF_ROLES.map((r) => r.id);

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function toSafeStaffAccount(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    engineerId: row.engineer_id || '',
    onigcReg: row.onigc_reg || '',
    specialty: row.specialty || '',
    status: row.status,
    hasStoredPassword: Boolean(row.password_vault),
    createdAt: row.created_at || '',
  };
}

function getAllValidators() {
  const list = ENGINEERS_ONIGC.map((e) => Object.assign({}, e));
  const staffRows = db
    .prepare("SELECT * FROM staff_accounts WHERE role IN ('engineer', 'onac') ORDER BY role ASC, name ASC")
    .all();

  staffRows.forEach((row) => {
    const valId = row.engineer_id || row.id;
    const order = row.role === 'onac' ? 'ONAC' : 'ONIGC';
    const existing = list.find((e) => e.id === valId);
    if (existing) {
      existing.name = row.name || existing.name;
      existing.reg = row.onigc_reg || existing.reg;
      existing.order = order;
      if (row.specialty) existing.specialty = row.specialty;
      existing.status = row.status;
      existing.staffAccountId = row.id;
    } else {
      list.push({
        id: valId,
        name: row.name,
        reg: row.onigc_reg || order,
        order,
        specialty: row.specialty || (order === 'ONAC' ? 'Architecture' : 'Génie Civil'),
        status: row.status,
        staffAccountId: row.id,
      });
    }
  });

  return list;
}

function authenticateStaff(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const row = db
    .prepare('SELECT * FROM staff_accounts WHERE lower(email) = ?')
    .get(cleanEmail);
  if (!row || row.status !== 'Actif') return null;
  if (!auth.verifyPassword(password, row.password_hash)) return null;

  const token = auth.generateSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (token, account_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    row.id,
    expiresAt
  );
  return { token, expiresAt, account: toSafeStaffAccount(row) };
}

function getSessionAccount(token) {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT s.token, s.expires_at, a.*
       FROM sessions s
       JOIN staff_accounts a ON a.id = s.account_id
       WHERE s.token = ?`
    )
    .get(token);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now() || row.status !== 'Actif') {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return toSafeStaffAccount(row);
}

function deleteSession(token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

function listStaffAccounts() {
  return db
    .prepare(
      `SELECT * FROM staff_accounts
       ORDER BY CASE role
         WHEN 'engineer' THEN 1
         WHEN 'onac' THEN 2
         WHEN 'mairie' THEN 3
         WHEN 'admin' THEN 4
         ELSE 5
       END, name ASC`
    )
    .all()
    .map(toSafeStaffAccount);
}

function getStaffAccountById(id) {
  const row = db.prepare('SELECT * FROM staff_accounts WHERE id = ?').get(id);
  return row ? toSafeStaffAccount(row) : null;
}

function getStaffAccountPassword(id) {
  const row = db
    .prepare('SELECT id, email, name, password_vault FROM staff_accounts WHERE id = ?')
    .get(id);
  if (!row) return null;
  const plain = auth.decryptStaffPassword(row.password_vault);
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    hasStoredPassword: Boolean(plain),
    password: plain || '',
  };
}

function countActiveAdmins(excludeId) {
  if (excludeId) {
    return db
      .prepare("SELECT COUNT(*) AS c FROM staff_accounts WHERE role = 'admin' AND status = 'Actif' AND id != ?")
      .get(excludeId).c;
  }
  return db
    .prepare("SELECT COUNT(*) AS c FROM staff_accounts WHERE role = 'admin' AND status = 'Actif'")
    .get().c;
}

function createStaffAccount(payload) {
  const name = String(payload.name || '').trim();
  const email = String(payload.email || '').trim().toLowerCase();
  const role = String(payload.role || 'engineer').trim();
  const reg = String(payload.onigcReg || payload.registration || '').trim();
  const specialty = String(payload.specialty || '').trim();
  const password = String(payload.password || '');
  const status = STAFF_STATUSES.includes(payload.status) ? payload.status : 'Actif';

  if (!name) {
    throw createHttpError(400, 'Le nom complet est requis.');
  }
  if (!isValidEmail(email)) {
    throw createHttpError(400, 'Veuillez saisir une adresse email professionnelle valide.');
  }
  if (!VALID_STAFF_ROLE_IDS.includes(role)) {
    throw createHttpError(400, `Rôle invalide. Rôles autorisés : ${VALID_STAFF_ROLE_IDS.join(', ')}.`);
  }
  if (password.length < 8) {
    throw createHttpError(400, 'Le mot de passe doit contenir au moins 8 caractères.');
  }

  const duplicate = db.prepare('SELECT id FROM staff_accounts WHERE lower(email) = ?').get(email);
  if (duplicate) {
    throw createHttpError(409, `Un compte existe déjà pour l’adresse ${email}.`);
  }

  const roleMeta = getStaffRoleMeta(role);
  const id = `${roleMeta.idPrefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const isValidator = role === 'engineer' || role === 'onac';
  const engineerId = isValidator ? String(payload.engineerId || id).trim() : '';

  db.prepare(`
    INSERT INTO staff_accounts (id, email, name, role, engineer_id, onigc_reg, specialty, password_hash, password_vault, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    email,
    name,
    role,
    engineerId,
    reg,
    specialty,
    auth.hashPassword(password),
    auth.encryptStaffPassword(password),
    status
  );

  return getStaffAccountById(id);
}

function updateStaffAccount(id, payload, actorAccount) {
  const existing = db.prepare('SELECT * FROM staff_accounts WHERE id = ?').get(id);
  if (!existing) return null;

  const isSelf = Boolean(actorAccount && actorAccount.id === existing.id);
  const nextName = payload.name !== undefined ? String(payload.name || '').trim() : existing.name;
  const nextEmail =
    payload.email !== undefined ? String(payload.email || '').trim().toLowerCase() : existing.email;
  const nextRole = payload.role !== undefined ? String(payload.role || '').trim() : existing.role;
  const nextReg =
    payload.onigcReg !== undefined
      ? String(payload.onigcReg || '').trim()
      : payload.registration !== undefined
      ? String(payload.registration || '').trim()
      : existing.onigc_reg || '';
  const nextSpecialty =
    payload.specialty !== undefined ? String(payload.specialty || '').trim() : existing.specialty || '';
  const nextStatus =
    payload.status !== undefined
      ? STAFF_STATUSES.includes(payload.status)
        ? payload.status
        : existing.status
      : existing.status;
  const rawPassword = payload.password !== undefined ? String(payload.password || '') : '';

  if (!nextName) {
    throw createHttpError(400, 'Le nom complet est requis.');
  }
  if (!isValidEmail(nextEmail)) {
    throw createHttpError(400, 'Veuillez saisir une adresse email professionnelle valide.');
  }
  if (!VALID_STAFF_ROLE_IDS.includes(nextRole)) {
    throw createHttpError(400, `Rôle invalide. Rôles autorisés : ${VALID_STAFF_ROLE_IDS.join(', ')}.`);
  }
  if (rawPassword && rawPassword.length < 8) {
    throw createHttpError(400, 'Le nouveau mot de passe doit contenir au moins 8 caractères.');
  }

  const duplicate = db
    .prepare('SELECT id FROM staff_accounts WHERE lower(email) = ? AND id != ?')
    .get(nextEmail, existing.id);
  if (duplicate) {
    throw createHttpError(409, `Un autre compte utilise déjà l’adresse ${nextEmail}.`);
  }

  if (isSelf && nextStatus !== 'Actif') {
    throw createHttpError(400, 'Vous ne pouvez pas suspendre votre propre compte administrateur.');
  }
  if (isSelf && nextRole !== 'admin') {
    throw createHttpError(400, 'Vous ne pouvez pas retirer vos propres privilèges administrateur.');
  }
  if (
    existing.role === 'admin' &&
    existing.status === 'Actif' &&
    (nextRole !== 'admin' || nextStatus !== 'Actif') &&
    countActiveAdmins(existing.id) === 0
  ) {
    throw createHttpError(400, 'Impossible de suspendre ou rétrograder le dernier administrateur actif.');
  }

  const isValidator = nextRole === 'engineer' || nextRole === 'onac';
  const nextEngineerId = isValidator
    ? String(payload.engineerId !== undefined ? payload.engineerId : existing.engineer_id || existing.id).trim()
    : '';
  const nextPasswordHash = rawPassword ? auth.hashPassword(rawPassword) : existing.password_hash;
  const nextPasswordVault = rawPassword
    ? auth.encryptStaffPassword(rawPassword)
    : existing.password_vault || '';

  db.prepare(`
    UPDATE staff_accounts
    SET email = ?, name = ?, role = ?, engineer_id = ?, onigc_reg = ?, specialty = ?, password_hash = ?, password_vault = ?, status = ?
    WHERE id = ?
  `).run(
    nextEmail,
    nextName,
    nextRole,
    nextEngineerId,
    nextReg,
    nextSpecialty,
    nextPasswordHash,
    nextPasswordVault,
    nextStatus,
    existing.id
  );

  // Révoquer les sessions actives si suspension, changement de mot de passe ou changement de rôle
  if (nextStatus !== 'Actif' || Boolean(rawPassword) || nextRole !== existing.role) {
    db.prepare('DELETE FROM sessions WHERE account_id = ?').run(existing.id);
  }

  return getStaffAccountById(existing.id);
}

function deleteStaffAccount(id, actorAccount) {
  const existing = db.prepare('SELECT * FROM staff_accounts WHERE id = ?').get(id);
  if (!existing) return false;

  if (actorAccount && actorAccount.id === existing.id) {
    throw createHttpError(400, 'Vous ne pouvez pas supprimer votre propre compte connecté.');
  }
  if (
    existing.role === 'admin' &&
    existing.status === 'Actif' &&
    countActiveAdmins(existing.id) === 0
  ) {
    throw createHttpError(400, 'Impossible de supprimer le dernier compte administrateur actif.');
  }

  db.prepare('DELETE FROM sessions WHERE account_id = ?').run(existing.id);
  const res = db.prepare('DELETE FROM staff_accounts WHERE id = ?').run(existing.id);
  return res.changes > 0;
}

function normalizeDigits(str) {
  return String(str || '').replace(/\D+/g, '');
}

function buildSignedDeliverablesForOrder(order, proj) {
  const deliverableLinks = [];
  if (!order || !proj || !proj.deliverables) return deliverableLinks;
  const hasFlexPending = Array.isArray(order.flexOptions) && order.flexOptions.length > 0;
  const canDownload =
    order.status === 'Livré' || (order.status === 'Payé' && !hasFlexPending);
  if (!canDownload) return deliverableLinks;

  Object.keys(DELIVERABLE_LABELS).forEach((k) => {
    if (k === 'dwg') {
      const dwgFormats =
        proj.deliverables.dwgFormats && typeof proj.deliverables.dwgFormats === 'object'
          ? proj.deliverables.dwgFormats
          : {};
      const formatKeys = Object.keys(dwgFormats).filter((fk) => dwgFormats[fk]);
      if (formatKeys.length > 0) {
        formatKeys.forEach((fk) => {
          const val = dwgFormats[fk];
          const fmtMeta = (CAO_FORMAT_OPTIONS || []).find((o) => o.key === fk);
          const fmtLabel = fmtMeta ? fmtMeta.label : fk.toUpperCase();
          if (String(val).startsWith('/api/deliverables/')) {
            const fname = decodeURIComponent(val.split('/').pop());
            deliverableLinks.push({
              key: `dwg:${fk}`,
              format: fk,
              formatLabel: fmtLabel,
              label: `Source CAO modifiable — ${fmtLabel}`,
              filename: fname,
              downloadUrl: auth.signDeliverableUrl(fname, order.id, 1800),
              ready: true,
            });
          } else {
            deliverableLinks.push({
              key: `dwg:${fk}`,
              format: fk,
              formatLabel: fmtLabel,
              label: `Source CAO modifiable — ${fmtLabel}`,
              filename: String(val),
              downloadUrl: null,
              ready: false,
            });
          }
        });
        return;
      }
    }

    const val = proj.deliverables[k];
    if (!val) return;
    if (String(val).startsWith('/api/deliverables/')) {
      const fname = decodeURIComponent(val.split('/').pop());
      deliverableLinks.push({
        key: k,
        label: DELIVERABLE_LABELS[k],
        filename: fname,
        downloadUrl: auth.signDeliverableUrl(fname, order.id, 1800),
        ready: true,
      });
    } else {
      deliverableLinks.push({
        key: k,
        label: DELIVERABLE_LABELS[k],
        filename: String(val),
        downloadUrl: null,
        ready: false,
      });
    }
  });
  return deliverableLinks;
}

function trackClientOrder(orderId, contact) {
  const cleanId = String(orderId || '').trim().toUpperCase();
  const cleanContact = String(contact || '').trim();
  if (!cleanId || !cleanContact) return null;

  const row = db.prepare('SELECT * FROM orders WHERE upper(id) = ?').get(cleanId);
  if (!row) return null;

  const inputEmail = cleanContact.toLowerCase();
  const orderEmail = String(row.email || '').trim().toLowerCase();
  const inputDigits = normalizeDigits(cleanContact);
  const orderDigits = normalizeDigits(row.phone);

  const emailMatch = Boolean(orderEmail && inputEmail === orderEmail);
  const phoneMatch = Boolean(
    inputDigits.length >= 6 &&
      orderDigits.length >= 6 &&
      (orderDigits.endsWith(inputDigits) || inputDigits.endsWith(orderDigits))
  );

  if (!emailMatch && !phoneMatch) return null;

  const order = rowToOrder(row);
  const proj = getProjectById(order.planId);
  const deliverableLinks = buildSignedDeliverablesForOrder(order, proj);
  const permisRow = db
    .prepare('SELECT * FROM dossiers_permis WHERE upper(order_id) = ? ORDER BY updated_at DESC LIMIT 1')
    .get(cleanId);
  const permisDossier = permisRow ? mapPermisRow(permisRow) : null;

  return {
    id: order.id,
    date: order.date,
    client: order.client,
    city: order.city,
    planId: order.planId,
    planName: order.planName,
    flexOptions: order.flexOptions,
    note: order.note,
    amount: order.amount,
    payment: order.payment,
    status: order.status,
    engineer: order.engineer,
    qrCodeId: proj ? proj.qrCodeId : '',
    onigcValidated: proj ? proj.onigcValidated : false,
    deliverables: deliverableLinks,
    permisDossier,
  };
}

function seedIfEmpty() {
  const projectCount = db.prepare('SELECT COUNT(*) AS c FROM projects').get().c;
  if (projectCount === 0) {
    SEED_PROJECTS.forEach((p) => upsertProject(p));
  }

  const orderCount = db.prepare('SELECT COUNT(*) AS c FROM orders').get().c;
  if (orderCount === 0) {
    SEED_ORDERS.forEach((o) => createOrder(o));
  }

  const matCount = db.prepare('SELECT COUNT(*) AS c FROM pricing_materials').get().c;
  if (matCount === 0) {
    resetPricing();
  }

  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (userCount === 0) {
    const stmt = db.prepare(
      'INSERT INTO users (id, name, role, plan, city, status, orders_count) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    SEED_USERS.forEach((u) => stmt.run(u.id, u.name, u.role, u.plan, u.city, u.status, u.ordersCount));
  }

  const leadCount = db.prepare('SELECT COUNT(*) AS c FROM b2b_leads').get().c;
  if (leadCount === 0) {
    const stmt = db.prepare(
      'INSERT INTO b2b_leads (id, tier, name, organization, email, phone, city, message, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    SEED_LEADS.forEach((l) =>
      stmt.run(l.id, l.tier, l.name, l.organization, l.email, l.phone, l.city, l.message, l.status)
    );
  }

  const staffCount = db.prepare('SELECT COUNT(*) AS c FROM staff_accounts').get().c;
  if (staffCount === 0) {
    const stmt = db.prepare(
      'INSERT INTO staff_accounts (id, email, name, role, engineer_id, onigc_reg, password_hash, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    stmt.run(
      'STAFF-ADMIN-1',
      'admin@masterdesign.cm',
      'Direction Master Design',
      'admin',
      '',
      'Direction Générale',
      auth.hashPassword('MasterDesign2026!'),
      'Actif'
    );
    stmt.run(
      'STAFF-ENG-1',
      'etoundi@masterdesign.cm',
      'Ing. Jean-Marc Etoundi',
      'engineer',
      'eng-1',
      'ONIGC N° 0412-GC',
      auth.hashPassword('Onigc2026!'),
      'Actif'
    );
  }

  // Toujours garantir la présence du compte pilote Agent Mairie (Yaoundé 5e)
  db.prepare(`
    INSERT OR IGNORE INTO staff_accounts (id, email, name, role, engineer_id, onigc_reg, password_hash, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'STAFF-MAIRIE-YDE5',
    'urbanisme@yde5.cm',
    'M. Alain Essomba — Service Urbanisme',
    'mairie',
    '',
    'Mairie de Yaoundé 5e',
    auth.hashPassword('Yde5Mairie2026!'),
    'Actif'
  );

  // Semer la grille tarifaire IA par défaut si vide
  const matrixCount = db.prepare('SELECT COUNT(*) AS c FROM pricing_matrix').get().c;
  if (matrixCount === 0) {
    savePricingMatrix(pricingConfig.DEFAULT_PRICING_MATRIX);
  }

  // Semer les ratios paramétriques matériaux par défaut si vide
  const ratiosCount = db.prepare('SELECT COUNT(*) AS c FROM materials_ratios').get().c;
  if (ratiosCount === 0) {
    saveMaterialsRatios({ bySystem: materialsRatiosConfig.MATERIAL_RATIOS_PER_M2 });
  }

  // Semer le calendrier promotionnel annuel si vide
  const calCount = db.prepare('SELECT COUNT(*) AS c FROM promo_calendar').get().c;
  if (calCount === 0) {
    (pricingConfig.DEFAULT_PROMO_EVENTS || []).forEach((ev) => upsertPromoEvent(ev));
  }

  // Semer 2 contrôles pilotes initiaux à la Mairie de Yaoundé 5e si le journal est vide
  const checkCount = db.prepare('SELECT COUNT(*) AS c FROM municipality_checks').get().c;
  if (checkCount === 0) {
    const mairieAgent = {
      id: 'STAFF-MAIRIE-YDE5',
      name: 'M. Alain Essomba — Service Urbanisme',
      role: 'mairie',
      onigcReg: 'Mairie de Yaoundé 5e',
    };
    const mimb = getProjectById('MD-MIMB-001');
    if (mimb) {
      createMunicipalityCheck(
        {
          qrCodeId: mimb.qrCodeId,
          municipality: 'Mairie de Yaoundé 5e',
          permitRef: 'PB-YDE5-2026-014',
          applicantName: 'Famille Nkoa — Lotissement MAETUR Mimboman',
          verdict: 'Conforme',
          notes: 'Visas validation ONIGC & validation ONAC conformes, implantation vérifiée sur parcelle 20×15 m.',
        },
        mairieAgent
      );
    }
    createMunicipalityCheck(
      {
        orderId: 'CMD-2026-841',
        municipality: 'Mairie de Yaoundé 5e',
        permitRef: 'PB-YDE5-2026-019',
        applicantName: 'M. Rodrigue Mbarga',
        verdict: 'Réserve technique',
        notes: 'Certificat QR authentique ; attente plan définitif FlexPlan après adaptation pente 8 %.',
      },
      mairieAgent
    );
  }
}

function applyAdminPasswordOverride() {
  const newPass = process.env.SIDICAM_ADMIN_RESET_PASSWORD;
  if (!newPass) return;
  if (newPass.length < 10) {
    console.warn('[staff] SIDICAM_ADMIN_RESET_PASSWORD ignoré : minimum 10 caractères.');
    return;
  }
  const email = (process.env.SIDICAM_ADMIN_RESET_EMAIL || 'admin@masterdesign.cm').trim().toLowerCase();
  const row = db
    .prepare('SELECT id, password_hash FROM staff_accounts WHERE lower(email) = ?')
    .get(email);
  if (!row) {
    console.warn(`[staff] Réinitialisation ignorée : compte introuvable (${email}).`);
    return;
  }
  if (auth.verifyPassword(newPass, row.password_hash)) return; // déjà appliqué
  db.prepare('UPDATE staff_accounts SET password_hash = ? WHERE id = ?').run(auth.hashPassword(newPass), row.id);
  db.prepare('DELETE FROM sessions WHERE account_id = ?').run(row.id);
  console.log(`[staff] Mot de passe mis à jour pour ${email}. Supprimez SIDICAM_ADMIN_RESET_PASSWORD.`);
}

initSchema();
seedIfEmpty();
applyAdminPasswordOverride();

function getPricingMatrix() {
  const rows = db.prepare('SELECT * FROM pricing_matrix').all();
  const base = JSON.parse(JSON.stringify(pricingConfig.DEFAULT_PRICING_MATRIX));
  if (!rows || rows.length === 0) return base;

  let bonus = base.duplexBonusPercent;
  rows.forEach((r) => {
    if (base.grid[r.gamme] && Object.prototype.hasOwnProperty.call(base.grid[r.gamme], r.capacity_key)) {
      base.grid[r.gamme][r.capacity_key] = Number(r.price) || base.grid[r.gamme][r.capacity_key];
      bonus = Number(r.duplex_bonus_percent);
    }
  });
  base.duplexBonusPercent = Number.isFinite(bonus) ? bonus : base.duplexBonusPercent;
  return base;
}

function savePricingMatrix(matrixPayload) {
  const payload = matrixPayload && matrixPayload.grid ? matrixPayload : pricingConfig.DEFAULT_PRICING_MATRIX;
  const bonus = Math.max(0, Math.min(100, Number(payload.duplexBonusPercent ?? 18)));
  const stmt = db.prepare(`
    INSERT INTO pricing_matrix (gamme, capacity_key, price, duplex_bonus_percent)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(gamme, capacity_key) DO UPDATE SET
      price = excluded.price,
      duplex_bonus_percent = excluded.duplex_bonus_percent
  `);
  ['economique', 'standard', 'luxe'].forEach((g) => {
    const row = (payload.grid && payload.grid[g]) || pricingConfig.DEFAULT_PRICING_MATRIX.grid[g];
    ['2ch', '3ch', '4ch', '5plus'].forEach((cap) => {
      const price = Math.max(5000, Math.round(Number(row[cap]) || 50000));
      stmt.run(g, cap, price, bonus);
    });
  });
  return getPricingMatrix();
}

function rowToPromoEvent(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category || 'global',
    startMonth: Number(row.start_month) || 1,
    startDay: Number(row.start_day) || 1,
    endMonth: Number(row.end_month) || 1,
    endDay: Number(row.end_day) || 1,
    suggestedCode: row.suggested_code || '',
    suggestedDiscount: Number(row.suggested_discount) || 15,
    targetGamme: row.target_gamme || 'all',
    description: row.description || '',
    enabled: Boolean(row.enabled),
  };
}

function getPromoCalendar() {
  const rows = db
    .prepare('SELECT * FROM promo_calendar ORDER BY start_month ASC, start_day ASC')
    .all()
    .map(rowToPromoEvent);
  return pricingConfig.evaluatePromoCalendarStatus(rows);
}

function upsertPromoEvent(ev) {
  const id = String(ev.id || `evt-${Date.now().toString(36)}`).trim();
  const name = String(ev.name || '').trim();
  if (!name) throw createHttpError(400, 'Le nom de l’événement est requis.');
  db.prepare(`
    INSERT INTO promo_calendar (
      id, name, category, start_month, start_day, end_month, end_day,
      suggested_code, suggested_discount, target_gamme, description, enabled
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      category = excluded.category,
      start_month = excluded.start_month,
      start_day = excluded.start_day,
      end_month = excluded.end_month,
      end_day = excluded.end_day,
      suggested_code = excluded.suggested_code,
      suggested_discount = excluded.suggested_discount,
      target_gamme = excluded.target_gamme,
      description = excluded.description,
      enabled = excluded.enabled
  `).run(
    id,
    name,
    ev.category === 'local' ? 'local' : 'global',
    Math.min(12, Math.max(1, Number(ev.startMonth) || 1)),
    Math.min(31, Math.max(1, Number(ev.startDay) || 1)),
    Math.min(12, Math.max(1, Number(ev.endMonth) || Number(ev.startMonth) || 1)),
    Math.min(31, Math.max(1, Number(ev.endDay) || Number(ev.startDay) || 1)),
    String(ev.suggestedCode || '').trim().toUpperCase(),
    Math.min(80, Math.max(1, Number(ev.suggestedDiscount) || 15)),
    ['all', 'economique', 'standard', 'luxe'].includes(ev.targetGamme) ? ev.targetGamme : 'all',
    String(ev.description || '').trim(),
    ev.enabled === false ? 0 : 1
  );
  return getPromoCalendar();
}

function deletePromoEvent(id) {
  const res = db.prepare('DELETE FROM promo_calendar WHERE id = ?').run(id);
  return res.changes > 0;
}

function rowToPromotion(row) {
  if (!row) return null;
  return {
    id: row.id,
    nom_evenement: row.nom_evenement,
    code_promo: row.code_promo || '',
    pourcentage_remise: Number(row.pourcentage_remise) || 0,
    gamme_cible: row.gamme_cible || 'all',
    date_debut: row.date_debut,
    date_fin: row.date_fin,
    actif: Boolean(row.actif),
    created_by: row.created_by || '',
    created_at: row.created_at || '',
  };
}

function expireOutdatedPromotions() {
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  db.prepare("UPDATE promotions_actives SET actif = 0 WHERE actif = 1 AND date_fin < ?").run(todayIso);
}

function getActivePromotions() {
  expireOutdatedPromotions();
  return db
    .prepare('SELECT * FROM promotions_actives WHERE actif = 1 ORDER BY pourcentage_remise DESC, created_at DESC')
    .all()
    .map(rowToPromotion)
    .filter((p) => pricingConfig.isPromotionCurrentlyValid(p));
}

function getAllPromotions() {
  expireOutdatedPromotions();
  return db
    .prepare('SELECT * FROM promotions_actives ORDER BY actif DESC, created_at DESC')
    .all()
    .map(rowToPromotion);
}

function createPromotion(payload, actorAccount) {
  const nom = String(payload.nom_evenement || payload.name || '').trim();
  const pct = Math.round(Number(payload.pourcentage_remise ?? payload.discountPercent ?? 0));
  const gamme = ['all', 'economique', 'standard', 'luxe'].includes(
    String(payload.gamme_cible || 'all').toLowerCase()
  )
    ? String(payload.gamme_cible || 'all').toLowerCase()
    : 'all';
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const dateDebut = String(payload.date_debut || todayIso).trim();
  const dateFin = String(payload.date_fin || todayIso).trim();
  const code = String(payload.code_promo || '').trim().toUpperCase();

  if (!nom) throw createHttpError(400, 'Le nom de la promotion est requis.');
  if (pct < 1 || pct > 80) {
    throw createHttpError(400, 'Le pourcentage de remise doit être compris entre 1 % et 80 %.');
  }
  if (dateFin < dateDebut) {
    throw createHttpError(400, 'La date de fin doit être postérieure ou égale à la date de début.');
  }

  const id = `PROMO-${now.getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  db.prepare(`
    INSERT INTO promotions_actives (
      id, nom_evenement, code_promo, pourcentage_remise, gamme_cible, date_debut, date_fin, actif, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    id,
    nom,
    code,
    pct,
    gamme,
    dateDebut,
    dateFin,
    (actorAccount && actorAccount.email) || 'admin'
  );

  return rowToPromotion(db.prepare('SELECT * FROM promotions_actives WHERE id = ?').get(id));
}

function deactivatePromotion(id) {
  const res = db.prepare('UPDATE promotions_actives SET actif = 0 WHERE id = ?').run(id);
  return res.changes > 0;
}

function deactivateAllPromotions() {
  const res = db.prepare('UPDATE promotions_actives SET actif = 0 WHERE actif = 1').run();
  return res.changes;
}

function getMaterialsRatios() {
  const rows = db.prepare('SELECT * FROM materials_ratios').all();
  const def = materialsRatiosConfig.MATERIAL_RATIOS_PER_M2;
  const bySystem = JSON.parse(JSON.stringify(def));
  if (!rows || rows.length === 0) return { bySystem };

  rows.forEach((r) => {
    if (bySystem[r.system_key]) {
      const parsed = safeJson(r.ratios_json, {});
      bySystem[r.system_key] = Object.assign({}, bySystem[r.system_key], parsed);
    }
  });
  return { bySystem };
}

function saveMaterialsRatios(payload) {
  const def = materialsRatiosConfig.MATERIAL_RATIOS_PER_M2;
  const stmt = db.prepare(`
    INSERT INTO materials_ratios (system_key, ratios_json)
    VALUES (?, ?)
    ON CONFLICT(system_key) DO UPDATE SET ratios_json = excluded.ratios_json
  `);
  (materialsRatiosConfig.SYSTEM_RATIO_KEYS || ['BTC', 'PARPAINGS', 'BETON_ARME']).forEach((sysKey) => {
    const incoming = (payload && payload.bySystem && payload.bySystem[sysKey]) || def[sysKey];
    const clean = Object.assign({}, def[sysKey]);
    Object.keys(def[sysKey]).forEach((k) => {
      const n = Number(incoming[k]);
      if (Number.isFinite(n) && n >= 0) clean[k] = n;
    });
    stmt.run(sysKey, JSON.stringify(clean));
  });
  return getMaterialsRatios();
}

/* ==========================================================================
   DOSSIERS PERMIS D'IMPLANTER & PERMIS DE BATIR (SQLite unifie)
   ========================================================================== */
const PERMIS_TYPES = ['implanter', 'batir'];
const PERMIS_STATUSES = ['brouillon', 'a_completer', 'depose', 'en_instruction', 'valide', 'rejete'];
const PERMIS_PIECE_STATUSES = ['manquant', 'fourni', 'valide'];

const PERMIS_CHECKLIST_TEMPLATES = {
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

function addDaysIso(dateStr, days) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function normalizePermisPieces(typePermis, rawPieces) {
  const tpl = PERMIS_CHECKLIST_TEMPLATES[typePermis === 'batir' ? 'batir' : 'implanter'];
  let incoming = [];
  if (Array.isArray(rawPieces)) {
    incoming = rawPieces;
  } else if (typeof rawPieces === 'string' && rawPieces.trim()) {
    try {
      const parsed = JSON.parse(rawPieces);
      if (Array.isArray(parsed)) incoming = parsed;
    } catch (_) {}
  }
  const byKey = new Map(incoming.map((item) => [item && item.key, item]));
  return tpl.map((def) => {
    const prev = byKey.get(def.key) || {};
    const status = PERMIS_PIECE_STATUSES.includes(prev.status) ? prev.status : 'manquant';
    return {
      key: def.key,
      label: def.label,
      copies: def.copies,
      status,
      fileUrl: typeof prev.fileUrl === 'string' ? prev.fileUrl : '',
      fileName: typeof prev.fileName === 'string' ? prev.fileName : '',
      uploadedAt: typeof prev.uploadedAt === 'string' ? prev.uploadedAt : '',
    };
  });
}

function parseGpsCoords(raw) {
  if (!raw) return null;
  if (typeof raw === 'object' && raw.lat != null && raw.lng != null) {
    const lat = Number(raw.lat);
    const lng = Number(raw.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.lat != null && parsed.lng != null) {
        const lat = Number(parsed.lat);
        const lng = Number(parsed.lng);
        return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
      }
    } catch (_) {
      const parts = raw.split(',').map((s) => Number(s.trim()));
      if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
        return { lat: parts[0], lng: parts[1] };
      }
    }
  }
  return null;
}

function diffDaysIso(targetIso, baseIso) {
  if (!targetIso || !baseIso) return null;
  const a = new Date(targetIso.slice(0, 10) + 'T00:00:00Z');
  const b = new Date(baseIso.slice(0, 10) + 'T00:00:00Z');
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}

function mapPermisRow(row) {
  if (!row) return null;
  const pieces = normalizePermisPieces(row.type_permis, row.pieces_json);
  const acquiredPieces = pieces.filter((p) => p.status === 'fourni' || p.status === 'valide');
  const missingPieces = pieces.filter((p) => p.status === 'manquant');
  const providedCount = acquiredPieces.length;
  const validatedCount = pieces.filter((p) => p.status === 'valide').length;
  const isComplete = pieces.length > 0 && missingPieces.length === 0;
  const gps = parseGpsCoords(row.coordonnees_gps);
  const delaiCompletudeJours = Number(row.delai_completude_jours || 14);
  const createdDay = String(row.created_at || new Date().toISOString()).slice(0, 10);
  const dateLimiteCompletude =
    String(row.date_limite_completude || '').trim() || addDaysIso(createdDay, delaiCompletudeJours);
  const todayIso = new Date().toISOString().slice(0, 10);
  const daysRemaining = diffDaysIso(dateLimiteCompletude, todayIso);
  const statut = PERMIS_STATUSES.includes(row.statut) ? row.statut : 'a_completer';
  const isOverdue = Boolean(!isComplete && daysRemaining !== null && daysRemaining < 0);
  const devisPiece = pieces.find((p) => p.key === 'devis_photos');
  const devisUploaded = Boolean(devisPiece && (devisPiece.status === 'fourni' || devisPiece.status === 'valide'));
  const feeBreakdown = computeMairieFees(
    row.type_permis === 'batir' ? 'batir' : 'implanter',
    Number(row.montant_estime_travaux || 0),
    row.mairie_cible || 'Mairie de Yaoundé 5'
  );
  const mairieAccount = getMairieAccountByName(row.mairie_cible || 'Mairie de Yaoundé 5');
  const latestMairiePay = db
    .prepare('SELECT * FROM paiements_mairie WHERE dossier_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(row.id);

  return {
    id: row.id,
    numeroDossier: row.numero_dossier,
    projetId: row.projet_id || '',
    orderId: row.order_id || '',
    typePermis: row.type_permis === 'batir' ? 'batir' : 'implanter',
    mairieCible: row.mairie_cible || 'Mairie de Yaoundé 5',
    demandeurNom: row.demandeur_nom || '',
    demandeurContact: row.demandeur_contact || '',
    coordonneesGps: gps,
    statut,
    montantEstimeTravaux: Number(row.montant_estime_travaux || 0),
    taxeEstimee1Pct: Number(row.taxe_estimee_1pct || 0),
    devisUploaded,
    mairieFeeBreakdown: feeBreakdown,
    totalAPayerMairie: Number(row.total_a_payer_mairie || feeBreakdown.totalAPayerMairie),
    paiementMairieStatut: row.paiement_mairie_statut || 'non_paye',
    mairieBankAccount: mairieAccount,
    latestMairiePayment: latestMairiePay ? mapMairiePaymentRow(latestMairiePay) : null,
    dateDepot: row.date_depot || '',
    dateEcheanceInstruction: row.date_echeance_instruction || '',
    dateLimiteCompletude,
    delaiCompletudeJours,
    daysRemaining,
    isOverdue,
    isComplete,
    qrCodeToken: row.qr_code_token,
    pieces,
    acquiredPieces,
    missingPieces,
    piecesProgress: {
      total: pieces.length,
      provided: providedCount,
      validated: validatedCount,
    },
    notes: row.notes || '',
    createdBy: row.created_by || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function listPermisDossiers() {
  const rows = db.prepare('SELECT * FROM dossiers_permis ORDER BY updated_at DESC, created_at DESC').all();
  return rows.map(mapPermisRow);
}

function getPermisDossierById(id) {
  const row = db.prepare('SELECT * FROM dossiers_permis WHERE id = ?').get(String(id || '').trim());
  return mapPermisRow(row);
}

function getPermisDossierByToken(token) {
  const clean = String(token || '').trim();
  if (!clean) return null;
  const row = db
    .prepare('SELECT * FROM dossiers_permis WHERE qr_code_token = ? OR numero_dossier = ?')
    .get(clean, clean);
  return mapPermisRow(row);
}

function createPermisDossier(payload = {}, actor = '') {
  const typePermis = payload.typePermis === 'batir' ? 'batir' : 'implanter';
  const id = `PRM-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const year = new Date().getFullYear();
  const prefix = typePermis === 'batir' ? 'MD-BAT' : 'MD-IMP';
  const numeroDossier =
    String(payload.numeroDossier || '').trim() ||
    `${prefix}-${year}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const qrCodeToken =
    String(payload.qrCodeToken || '').trim() ||
    `SIDI-PRM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  const pieces = normalizePermisPieces(typePermis, payload.pieces);
  const allProvided = pieces.length > 0 && pieces.every((p) => p.status === 'fourni' || p.status === 'valide');
  let statut = PERMIS_STATUSES.includes(payload.statut) ? payload.statut : (allProvided ? 'depose' : 'a_completer');
  if (allProvided && (statut === 'a_completer' || statut === 'brouillon')) {
    statut = 'depose';
  }
  const montant = Math.max(0, Math.round(Number(payload.montantEstimeTravaux || 0)));
  const taxe = Math.round(montant * 0.01);
  const todayIso = new Date().toISOString().slice(0, 10);
  const delaiCompletudeJours = [7, 14, 30].includes(Number(payload.delaiCompletudeJours))
    ? Number(payload.delaiCompletudeJours)
    : 14;
  const dateLimiteCompletude =
    String(payload.dateLimiteCompletude || '').trim() || addDaysIso(todayIso, delaiCompletudeJours);
  const dateDepot =
    String(payload.dateDepot || '').trim() ||
    (statut === 'depose' || statut === 'en_instruction' || statut === 'valide' ? todayIso : '');
  const defaultDays = typePermis === 'implanter' ? 15 : 45;
  const dateEcheance =
    String(payload.dateEcheanceInstruction || '').trim() ||
    (dateDepot ? addDaysIso(dateDepot, defaultDays) : '');
  const gps = parseGpsCoords(payload.coordonneesGps);
  const mairieCible = String(payload.mairieCible || 'Mairie de Yaoundé 5').trim();
  const feeBreakdown = computeMairieFees(typePermis, montant, mairieCible);

  db.prepare(`
    INSERT INTO dossiers_permis (
      id, numero_dossier, projet_id, order_id, type_permis, mairie_cible,
      demandeur_nom, demandeur_contact, coordonnees_gps, statut,
      montant_estime_travaux, taxe_estimee_1pct, date_depot,
      date_echeance_instruction, date_limite_completude, delai_completude_jours,
      qr_code_token, pieces_json, frais_dossier_details_json, total_a_payer_mairie,
      paiement_mairie_statut, notes, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    numeroDossier,
    String(payload.projetId || '').trim(),
    String(payload.orderId || '').trim(),
    typePermis,
    mairieCible,
    String(payload.demandeurNom || '').trim(),
    String(payload.demandeurContact || '').trim(),
    gps ? JSON.stringify(gps) : '',
    statut,
    montant,
    taxe,
    dateDepot,
    dateEcheance,
    dateLimiteCompletude,
    delaiCompletudeJours,
    qrCodeToken,
    JSON.stringify(pieces),
    JSON.stringify(feeBreakdown),
    feeBreakdown.totalAPayerMairie,
    'non_paye',
    String(payload.notes || '').trim(),
    String(actor || '').trim()
  );

  return getPermisDossierById(id);
}

function updatePermisDossier(id, payload = {}) {
  const existing = db.prepare('SELECT * FROM dossiers_permis WHERE id = ?').get(String(id || '').trim());
  if (!existing) return null;

  const typePermis = payload.typePermis
    ? (payload.typePermis === 'batir' ? 'batir' : 'implanter')
    : existing.type_permis;
  const pieces =
    payload.pieces !== undefined
      ? normalizePermisPieces(typePermis, payload.pieces)
      : normalizePermisPieces(typePermis, existing.pieces_json);
  const allProvided = pieces.length > 0 && pieces.every((p) => p.status === 'fourni' || p.status === 'valide');

  let statut = payload.statut && PERMIS_STATUSES.includes(payload.statut) ? payload.statut : existing.statut;
  const todayIso = new Date().toISOString().slice(0, 10);
  let dateDepot =
    payload.dateDepot !== undefined
      ? String(payload.dateDepot || '').trim()
      : existing.date_depot || '';
  const defaultDays = typePermis === 'implanter' ? 15 : 45;
  let dateEcheance =
    payload.dateEcheanceInstruction !== undefined
      ? String(payload.dateEcheanceInstruction || '').trim()
      : existing.date_echeance_instruction || '';

  // Passage automatique à 'depose' (Dossier complet) dès que toutes les pièces sont fournies
  if (allProvided && (statut === 'a_completer' || statut === 'brouillon')) {
    statut = 'depose';
    dateDepot = todayIso;
    dateEcheance = addDaysIso(todayIso, defaultDays);
  } else if (dateDepot && !dateEcheance) {
    dateEcheance = addDaysIso(dateDepot, defaultDays);
  }

  const montant =
    payload.montantEstimeTravaux !== undefined
      ? Math.max(0, Math.round(Number(payload.montantEstimeTravaux || 0)))
      : Number(existing.montant_estime_travaux || 0);
  const taxe = Math.round(montant * 0.01);

  const delaiCompletudeJours =
    payload.delaiCompletudeJours !== undefined && [7, 14, 30].includes(Number(payload.delaiCompletudeJours))
      ? Number(payload.delaiCompletudeJours)
      : Number(existing.delai_completude_jours || 14);
  const createdDay = String(existing.created_at || todayIso).slice(0, 10);
  const dateLimiteCompletude =
    payload.dateLimiteCompletude !== undefined && String(payload.dateLimiteCompletude).trim()
      ? String(payload.dateLimiteCompletude).trim()
      : payload.delaiCompletudeJours !== undefined
        ? addDaysIso(createdDay, delaiCompletudeJours)
        : existing.date_limite_completude || addDaysIso(createdDay, delaiCompletudeJours);

  const gps =
    payload.coordonneesGps !== undefined
      ? parseGpsCoords(payload.coordonneesGps)
      : parseGpsCoords(existing.coordonnees_gps);

  const nextMairieCible =
    payload.mairieCible !== undefined
      ? String(payload.mairieCible || 'Mairie de Yaoundé 5').trim()
      : existing.mairie_cible;
  const feeBreakdown = computeMairieFees(typePermis, montant, nextMairieCible);

  db.prepare(`
    UPDATE dossiers_permis SET
      numero_dossier = ?,
      projet_id = ?,
      order_id = ?,
      type_permis = ?,
      mairie_cible = ?,
      demandeur_nom = ?,
      demandeur_contact = ?,
      coordonnees_gps = ?,
      statut = ?,
      montant_estime_travaux = ?,
      taxe_estimee_1pct = ?,
      date_depot = ?,
      date_echeance_instruction = ?,
      date_limite_completude = ?,
      delai_completude_jours = ?,
      pieces_json = ?,
      frais_dossier_details_json = ?,
      total_a_payer_mairie = ?,
      notes = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    String(payload.numeroDossier || existing.numero_dossier).trim(),
    payload.projetId !== undefined ? String(payload.projetId || '').trim() : existing.projet_id,
    payload.orderId !== undefined ? String(payload.orderId || '').trim() : (existing.order_id || ''),
    typePermis,
    nextMairieCible,
    payload.demandeurNom !== undefined ? String(payload.demandeurNom || '').trim() : existing.demandeur_nom,
    payload.demandeurContact !== undefined ? String(payload.demandeurContact || '').trim() : existing.demandeur_contact,
    gps ? JSON.stringify(gps) : '',
    statut,
    montant,
    taxe,
    dateDepot,
    dateEcheance,
    dateLimiteCompletude,
    delaiCompletudeJours,
    JSON.stringify(pieces),
    JSON.stringify(feeBreakdown),
    feeBreakdown.totalAPayerMairie,
    payload.notes !== undefined ? String(payload.notes || '').trim() : existing.notes,
    existing.id
  );

  return getPermisDossierById(existing.id);
}

function getOrCreateClientPermisDossier(orderId, contact, typePermis = 'implanter') {
  const tracked = trackClientOrder(orderId, contact);
  if (!tracked) return null;
  if (tracked.permisDossier) return tracked.permisDossier;

  const proj = getProjectById(tracked.planId);
  const type = typePermis === 'batir' ? 'batir' : 'implanter';
  const mainImg = proj ? proj.mainImage : '';
  const pieces = normalizePermisPieces(type, []).map((pc) => {
    if (pc.key === 'plan_sommaire') {
      return {
        ...pc,
        status: 'fourni',
        fileUrl: mainImg || '',
        fileName: `${tracked.planId} — Plan SIDI-CAM acquis`,
      };
    }
    if (pc.key === 'devis_photos') {
      return {
        ...pc,
        status: 'fourni',
        fileUrl: mainImg || '',
        fileName: `${tracked.planId} — Devis estimatif SIDI-CAM`,
      };
    }
    return pc;
  });

  const estimatedBudget =
    Number(proj && proj.pricing && proj.pricing.packComplet) ||
    Number(proj && proj.estimatedCost ? proj.estimatedCost * 100 : 15000000);

  return createPermisDossier(
    {
      projetId: tracked.planId,
      orderId: tracked.id,
      typePermis: type,
      mairieCible: tracked.city ? `Mairie de ${tracked.city}` : 'Mairie de Yaoundé 5',
      demandeurNom: tracked.client,
      demandeurContact: contact,
      statut: 'a_completer',
      montantEstimeTravaux: estimatedBudget,
      delaiCompletudeJours: 14,
      pieces,
      notes: `Dossier initialisé depuis la commande ${tracked.id} (${tracked.planName}).`,
    },
    'client'
  );
}

function uploadClientPermisPiece(token, pieceKey, fileMeta = {}) {
  const existing = getPermisDossierByToken(token);
  if (!existing) return null;
  const updatedPieces = existing.pieces.map((pc) =>
    pc.key === pieceKey
      ? {
          ...pc,
          status: 'fourni',
          fileUrl: fileMeta.url || pc.fileUrl,
          fileName: fileMeta.originalName || fileMeta.filename || pc.fileName,
          uploadedAt: new Date().toISOString().slice(0, 10),
        }
      : pc
  );
  const patch = { pieces: updatedPieces };
  if (fileMeta.montantEstimeTravaux !== undefined && Number(fileMeta.montantEstimeTravaux) > 0) {
    patch.montantEstimeTravaux = Math.round(Number(fileMeta.montantEstimeTravaux));
  }
  return updatePermisDossier(existing.id, patch);
}

function mapMairieAccountRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    mairieNom: row.mairie_nom,
    banqueNom: row.banque_nom || 'Trésor Public / CCA Bank Cameroun',
    intituleCompte: row.intitule_compte || `Recette Municipale — ${row.mairie_nom}`,
    ribIban: row.rib_iban || '',
    codeGuichet: row.code_guichet || '',
    fraisTimbreFcfa: Number(row.frais_timbre_fcfa ?? 3000),
    fraisVisiteImplanterFcfa: Number(row.frais_visite_implanter_fcfa ?? 15000),
    fraisVisiteBatirFcfa: Number(row.frais_visite_batir_fcfa ?? 25000),
    actif: Boolean(row.actif),
    updatedAt: row.updated_at,
  };
}

function getMairieAccountByName(mairieNom) {
  const clean = String(mairieNom || '').trim();
  let row = clean
    ? db.prepare('SELECT * FROM mairie_accounts WHERE lower(mairie_nom) = lower(?) LIMIT 1').get(clean)
    : null;
  if (!row && clean) {
    row = db
      .prepare('SELECT * FROM mairie_accounts WHERE lower(mairie_nom) LIKE ? LIMIT 1')
      .get(`%${clean.toLowerCase()}%`);
  }
  if (!row) {
    row = db.prepare('SELECT * FROM mairie_accounts WHERE actif = 1 ORDER BY id LIMIT 1').get();
  }
  return (
    mapMairieAccountRow(row) || {
      id: 'MAIRIE-DEFAULT',
      mairieNom: clean || 'Mairie de Yaoundé 5',
      banqueNom: 'Trésor Public / CCA Bank Cameroun',
      intituleCompte: `Recette Municipale — ${clean || 'Mairie de Yaoundé 5'}`,
      ribIban: 'CM21 10039 00005 00045128901 44',
      codeGuichet: 'REC-MUN',
      fraisTimbreFcfa: 3000,
      fraisVisiteImplanterFcfa: 15000,
      fraisVisiteBatirFcfa: 25000,
      actif: true,
    }
  );
}

function listMairieAccounts() {
  return db.prepare('SELECT * FROM mairie_accounts ORDER BY mairie_nom ASC').all().map(mapMairieAccountRow);
}

function upsertMairieAccount(payload = {}) {
  const mairieNom = String(payload.mairieNom || '').trim();
  if (!mairieNom) throw new Error('Le nom de la mairie est requis.');
  const existing = db.prepare('SELECT * FROM mairie_accounts WHERE lower(mairie_nom) = lower(?)').get(mairieNom);
  const id = (existing && existing.id) || String(payload.id || '').trim() || `MAIRIE-${Date.now()}`;
  const banqueNom = String(payload.banqueNom || (existing && existing.banque_nom) || 'Trésor Public / CCA Bank Cameroun').trim();
  const intituleCompte = String(payload.intituleCompte || (existing && existing.intitule_compte) || `Recette Municipale — ${mairieNom}`).trim();
  const ribIban = String(payload.ribIban || (existing && existing.rib_iban) || '').trim();
  const codeGuichet = String(payload.codeGuichet || (existing && existing.code_guichet) || '').trim();
  const fraisTimbre = Math.max(0, Math.round(Number(payload.fraisTimbreFcfa ?? (existing ? existing.frais_timbre_fcfa : 3000))));
  const fraisImplanter = Math.max(0, Math.round(Number(payload.fraisVisiteImplanterFcfa ?? (existing ? existing.frais_visite_implanter_fcfa : 15000))));
  const fraisBatir = Math.max(0, Math.round(Number(payload.fraisVisiteBatirFcfa ?? (existing ? existing.frais_visite_batir_fcfa : 25000))));

  if (existing) {
    db.prepare(`
      UPDATE mairie_accounts SET
        banque_nom = ?, intitule_compte = ?, rib_iban = ?, code_guichet = ?,
        frais_timbre_fcfa = ?, frais_visite_implanter_fcfa = ?, frais_visite_batir_fcfa = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).run(banqueNom, intituleCompte, ribIban, codeGuichet, fraisTimbre, fraisImplanter, fraisBatir, existing.id);
  } else {
    db.prepare(`
      INSERT INTO mairie_accounts (id, mairie_nom, banque_nom, intitule_compte, rib_iban, code_guichet, frais_timbre_fcfa, frais_visite_implanter_fcfa, frais_visite_batir_fcfa, actif)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(id, mairieNom, banqueNom, intituleCompte, ribIban, codeGuichet, fraisTimbre, fraisImplanter, fraisBatir);
  }
  return getMairieAccountByName(mairieNom);
}

function computeMairieFees(typePermis, montantEstimeTravaux, mairieCible) {
  const acc = getMairieAccountByName(mairieCible);
  const montant = Math.max(0, Math.round(Number(montantEstimeTravaux || 0)));
  const taxe1Pct = Math.round(montant * 0.01);
  const fraisTimbre = Number(acc.fraisTimbreFcfa || 3000);
  const fraisEtudeVisite =
    typePermis === 'batir' ? Number(acc.fraisVisiteBatirFcfa || 25000) : Number(acc.fraisVisiteImplanterFcfa || 15000);
  const totalAPayerMairie = taxe1Pct + fraisTimbre + fraisEtudeVisite;
  return {
    montantEstimeTravaux: montant,
    taxe1Pct,
    fraisTimbre,
    fraisEtudeVisite,
    totalAPayerMairie,
  };
}

function mapMairiePaymentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    dossierId: row.dossier_id,
    numeroDossier: row.numero_dossier,
    mairieCible: row.mairie_cible,
    beneficiaireCompte: row.beneficiaire_compte,
    beneficiaireBanque: row.beneficiaire_banque,
    beneficiaireIntitule: row.beneficiaire_intitule,
    montantFcfa: Number(row.montant_fcfa || 0),
    canal: row.canal || 'bank',
    referenceBancaire: row.reference_bancaire || '',
    statut: row.statut || 'pending',
    quittanceToken: row.quittance_token,
    paidAt: row.paid_at || '',
    createdAt: row.created_at,
  };
}

function initiateMairiePayment(token, payload = {}) {
  const dossier = getPermisDossierByToken(token);
  if (!dossier) return null;
  const account = getMairieAccountByName(dossier.mairieCible);
  if (!account.ribIban) {
    throw new Error(`Aucun compte bancaire configuré pour ${dossier.mairieCible}.`);
  }
  const montantFcfa = Math.max(0, Number(dossier.totalAPayerMairie || 0));
  if (montantFcfa <= 0) {
    throw new Error('Le montant des frais Mairie est nul.');
  }

  const payId = `PAY-MAIRIE-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const quittanceToken = `QTT-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  const canal = String(payload.canal || 'bank').trim();
  const referenceBancaire =
    String(payload.referenceBancaire || '').trim() ||
    `VIR-MUN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const autoConfirm = Boolean(payload.autoConfirm);
  const statut = autoConfirm ? 'paid' : 'pending';
  const paidAt = autoConfirm ? new Date().toISOString() : '';

  db.prepare(`
    INSERT INTO paiements_mairie (
      id, dossier_id, numero_dossier, mairie_cible,
      beneficiaire_compte, beneficiaire_banque, beneficiaire_intitule,
      montant_fcfa, canal, reference_bancaire, statut, quittance_token, paid_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    payId,
    dossier.id,
    dossier.numeroDossier,
    dossier.mairieCible,
    account.ribIban,
    account.banqueNom,
    account.intituleCompte,
    montantFcfa,
    canal,
    referenceBancaire,
    statut,
    quittanceToken,
    paidAt
  );

  db.prepare("UPDATE dossiers_permis SET paiement_mairie_statut = ?, updated_at = datetime('now') WHERE id = ?").run(
    autoConfirm ? 'paye' : 'en_attente',
    dossier.id
  );

  return {
    payment: getMairiePaymentById(payId),
    dossier: getPermisDossierById(dossier.id),
  };
}

function confirmMairiePayment(paymentId, referenceBancaire) {
  const row = db.prepare('SELECT * FROM paiements_mairie WHERE id = ?').get(String(paymentId || '').trim());
  if (!row) return null;
  const nowIso = new Date().toISOString();
  const nextRef = String(referenceBancaire || row.reference_bancaire || '').trim();
  db.prepare("UPDATE paiements_mairie SET statut = 'paid', reference_bancaire = ?, paid_at = ? WHERE id = ?").run(
    nextRef,
    nowIso,
    row.id
  );
  db.prepare("UPDATE dossiers_permis SET paiement_mairie_statut = 'paye', updated_at = datetime('now') WHERE id = ?").run(
    row.dossier_id
  );
  return {
    payment: getMairiePaymentById(row.id),
    dossier: getPermisDossierById(row.dossier_id),
  };
}

function getMairiePaymentById(id) {
  const row = db.prepare('SELECT * FROM paiements_mairie WHERE id = ?').get(String(id || '').trim());
  return mapMairiePaymentRow(row);
}

function listMairiePayments(dossierId) {
  const rows = dossierId
    ? db.prepare('SELECT * FROM paiements_mairie WHERE dossier_id = ? ORDER BY created_at DESC').all(String(dossierId))
    : db.prepare('SELECT * FROM paiements_mairie ORDER BY created_at DESC').all();
  return rows.map(mapMairiePaymentRow);
}

function deletePermisDossier(id) {
  const res = db.prepare('DELETE FROM dossiers_permis WHERE id = ?').run(String(id || '').trim());
  return res.changes > 0;
}

module.exports = {
  DB_PATH,
  UPLOADS_PUBLIC_DIR,
  UPLOADS_DELIVERABLES_DIR,
  UPLOADS_PERMIS_DIR,
  ENGINEERS_ONIGC,
  getAllProjects,
  getPublishedFrontProjects,
  getPublicProjectDetail,
  getProjectById,
  verifyCertificateByCode,
  getAllMunicipalityChecks,
  getMunicipalityAuditSummary,
  createMunicipalityCheck,
  exportMunicipalityChecksCsv,
  upsertProject,
  deleteProject,
  getAllOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  recordNotificationLog,
  getAllNotificationLogs,
  getNotificationsForPayment,
  getNotificationsForOrder,
  createPaymentRecord,
  updatePaymentProviderRef,
  getPaymentById,
  getAllPayments,
  applyPaymentWebhook,
  getPricing,
  savePricing,
  resetPricing,
  getPricingMatrix,
  savePricingMatrix,
  getMaterialsRatios,
  saveMaterialsRatios,
  getPromoCalendar,
  upsertPromoEvent,
  deletePromoEvent,
  getActivePromotions,
  getAllPromotions,
  createPromotion,
  deactivatePromotion,
  deactivateAllPromotions,
  computeSimulatorConfig,
  getAllUsers,
  toggleUserStatus,
  getAllLeads,
  createLead,
  updateLeadStatus,
  authenticateStaff,
  getSessionAccount,
  deleteSession,
  listStaffAccounts,
  getStaffAccountById,
  getStaffAccountPassword,
  createStaffAccount,
  updateStaffAccount,
  deleteStaffAccount,
  getAllValidators,
  trackClientOrder,
  PERMIS_CHECKLIST_TEMPLATES,
  listPermisDossiers,
  getPermisDossierById,
  getPermisDossierByToken,
  createPermisDossier,
  updatePermisDossier,
  deletePermisDossier,
  getOrCreateClientPermisDossier,
  uploadClientPermisPiece,
  listMairieAccounts,
  getMairieAccountByName,
  upsertMairieAccount,
  computeMairieFees,
  initiateMairiePayment,
  confirmMairiePayment,
  getMairiePaymentById,
  listMairiePayments,
};
