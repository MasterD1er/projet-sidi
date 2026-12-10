/**
 * SIDI-CAM — Sauvegarde à chaud SQLite (VACUUM INTO) + Uploads + Vérification d'intégrité
 * Usage : npm run backup   (ou: node scripts/backup.js)
 * Master Design SARL — Yaoundé, Cameroun
 */
require('../backend/env');
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = process.env.SIDICAM_DATA_DIR || path.join(ROOT_DIR, 'data');
const UPLOADS_DIR = process.env.SIDICAM_UPLOADS_DIR || path.join(ROOT_DIR, 'uploads');
const BACKUP_ROOT = process.env.SIDICAM_BACKUP_DIR || path.join(ROOT_DIR, 'backups');
const DB_PATH = process.env.SIDICAM_DB_PATH || path.join(DATA_DIR, 'sidicam.db');
const KEEP_DAYS = Math.max(1, Number(process.env.SIDICAM_BACKUP_KEEP_DAYS) || 14);

function pad2(n) {
  return String(n).padStart(2, '0');
}

function timestampSlug(d) {
  return (
    d.getFullYear() +
    pad2(d.getMonth() + 1) +
    pad2(d.getDate()) +
    '-' +
    pad2(d.getHours()) +
    pad2(d.getMinutes()) +
    pad2(d.getSeconds())
  );
}

function copyDirRecursive(srcDir, dstDir) {
  if (!fs.existsSync(srcDir)) return { files: 0, bytes: 0 };
  fs.mkdirSync(dstDir, { recursive: true });
  let files = 0;
  let bytes = 0;
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const src = path.join(srcDir, entry.name);
    const dst = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      const sub = copyDirRecursive(src, dst);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      fs.copyFileSync(src, dst);
      files += 1;
      bytes += fs.statSync(dst).size;
    }
  }
  return { files, bytes };
}

function pruneOldBackups(backupRoot, keepDays) {
  if (!fs.existsSync(backupRoot)) return 0;
  const cutoff = Date.now() - keepDays * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const entry of fs.readdirSync(backupRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith('sidicam-backup-')) continue;
    const full = path.join(backupRoot, entry.name);
    const stat = fs.statSync(full);
    if (stat.mtimeMs < cutoff) {
      fs.rmSync(full, { recursive: true, force: true });
      removed += 1;
    }
  }
  return removed;
}

function runBackup() {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`Base SQLite introuvable : ${DB_PATH}`);
  }

  const now = new Date();
  const folderName = `sidicam-backup-${timestampSlug(now)}`;
  const targetDir = path.join(BACKUP_ROOT, folderName);
  fs.mkdirSync(targetDir, { recursive: true });

  const dbBackupPath = path.join(targetDir, 'sidicam.db');
  const escapedPath = dbBackupPath.replace(/'/g, "''");

  // 1. Hot consistent SQLite backup using VACUUM INTO (safe while server runs in WAL mode)
  const srcDb = new DatabaseSync(DB_PATH);
  try {
    srcDb.exec(`VACUUM INTO '${escapedPath}'`);
  } finally {
    srcDb.close();
  }

  // 2. Verify SQLite integrity of the backup copy
  const checkDb = new DatabaseSync(dbBackupPath, { readOnly: true });
  let integrityResult = 'unknown';
  try {
    const row = checkDb.prepare('PRAGMA integrity_check').get();
    integrityResult = row ? Object.values(row)[0] : 'unknown';
  } finally {
    checkDb.close();
  }

  if (String(integrityResult).toLowerCase() !== 'ok') {
    throw new Error(`Échec integrity_check sur le backup SQLite : ${integrityResult}`);
  }

  // 3. Copy public images & protected deliverables
  const uploadsStats = copyDirRecursive(UPLOADS_DIR, path.join(targetDir, 'uploads'));
  const dbSizeBytes = fs.statSync(dbBackupPath).size;

  const manifest = {
    createdAt: now.toISOString(),
    dbSource: DB_PATH,
    dbSizeBytes,
    sqliteIntegrity: integrityResult,
    uploadsFiles: uploadsStats.files,
    uploadsBytes: uploadsStats.bytes,
    retentionDays: KEEP_DAYS,
  };
  fs.writeFileSync(path.join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  // 4. Prune backups older than retention window
  const pruned = pruneOldBackups(BACKUP_ROOT, KEEP_DAYS);

  console.log('✓ Sauvegarde SIDI-CAM réussie :');
  console.log(`  - Dossier    : ${targetDir}`);
  console.log(`  - SQLite     : ${(dbSizeBytes / 1024).toFixed(1)} Ko (integrity_check=${integrityResult})`);
  console.log(`  - Uploads    : ${uploadsStats.files} fichier(s) (${(uploadsStats.bytes / (1024 * 1024)).toFixed(2)} Mo)`);
  console.log(`  - Rétention  : ${KEEP_DAYS} jours (${pruned} ancien(s) dossier(s) purgé(s))`);
}

try {
  runBackup();
} catch (err) {
  console.error('✕ Erreur sauvegarde SIDI-CAM :', err.message);
  process.exit(1);
}
