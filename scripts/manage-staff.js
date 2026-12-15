/**
 * SIDI-CAM — Utilitaire CLI de gestion des comptes Staff (Admin, Ingénieur ONIGC/ONAC, Agent Mairie)
 * Permet de changer les mots de passe de production et créer des comptes Agents Mairie sans toucher au code.
 *
 * Exemples :
 *   npm run staff -- list
 *   npm run staff -- passwd admin@masterdesign.cm "NouveauMotDePasseFort!2026"
 *   npm run staff -- add urbanisme2@yde5.cm "Mme Claire Atangana" mairie "Mairie de Yaoundé 5e" "MotDePasseFort!2026"
 *   npm run staff -- toggle urbanisme2@yde5.cm
 */
require('../backend/env');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const auth = require('../backend/auth');
const store = require('../backend/db');

const VALID_ROLES = ['admin', 'engineer', 'onac', 'mairie'];

function openDb() {
  return new DatabaseSync(store.DB_PATH);
}

function usage() {
  console.log('Usage : node scripts/manage-staff.js <commande> [arguments]');
  console.log('  list                                                 Liste tous les comptes staff');
  console.log('  passwd <email> <nouveau_mdp>                         Change le mot de passe et révoque les sessions');
  console.log('  add <email> <nom> <role> <structure_ou_reg> <mdp>    Crée un compte (role: admin | engineer | mairie)');
  console.log('  toggle <email>                                       Active / suspend un compte');
}

function main() {
  const [, , cmd, ...args] = process.argv;
  if (!cmd || cmd === '--help' || cmd === '-h') {
    usage();
    return;
  }

  const db = openDb();
  try {
    if (cmd === 'list') {
      const rows = db
        .prepare('SELECT id, email, name, role, onigc_reg, status, created_at FROM staff_accounts ORDER BY role, email')
        .all();
      console.table(rows);
      return;
    }

    if (cmd === 'passwd') {
      const [email, newPass] = args;
      if (!email || !newPass || newPass.length < 10) {
        throw new Error('Syntaxe : passwd <email> <nouveau_mdp> (minimum 10 caractères).');
      }
      const row = db
        .prepare('SELECT id, email FROM staff_accounts WHERE lower(email) = ?')
        .get(email.trim().toLowerCase());
      if (!row) throw new Error(`Compte introuvable : ${email}`);
      const hash = auth.hashPassword(newPass);
      db.prepare('UPDATE staff_accounts SET password_hash = ? WHERE id = ?').run(hash, row.id);
      const revoked = db.prepare('DELETE FROM sessions WHERE account_id = ?').run(row.id).changes;
      console.log(`✓ Mot de passe mis à jour pour ${row.email} (${revoked} session(s) révoquée(s)).`);
      return;
    }

    if (cmd === 'add') {
      const [email, name, role, reg, password] = args;
      if (!email || !name || !role || !password) {
        throw new Error('Syntaxe : add <email> <nom> <role:admin|engineer|mairie> <structure_ou_reg> <mdp>');
      }
      if (!VALID_ROLES.includes(role)) {
        throw new Error(`Rôle invalide "${role}". Valeurs autorisées : ${VALID_ROLES.join(', ')}`);
      }
      if (password.length < 10) {
        throw new Error('Le mot de passe doit contenir au moins 10 caractères.');
      }
      const cleanEmail = email.trim().toLowerCase();
      const exists = db.prepare('SELECT id FROM staff_accounts WHERE lower(email) = ?').get(cleanEmail);
      if (exists) throw new Error(`Un compte existe déjà pour ${cleanEmail}.`);

      const prefix =
        role === 'mairie'
          ? 'STAFF-MAIRIE'
          : role === 'admin'
          ? 'STAFF-ADMIN'
          : role === 'onac'
          ? 'STAFF-ONAC'
          : 'STAFF-ONIGC';
      const id = `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const engineerId = role === 'engineer' || role === 'onac' ? id : '';
      db.prepare(`
        INSERT INTO staff_accounts (id, email, name, role, engineer_id, onigc_reg, password_hash, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'Actif')
      `).run(id, cleanEmail, name.trim(), role, engineerId, String(reg || '').trim(), auth.hashPassword(password));
      console.log(`✓ Compte créé : ${id} | ${cleanEmail} | rôle=${role} | ${reg || '—'}`);
      return;
    }

    if (cmd === 'toggle') {
      const [email] = args;
      if (!email) throw new Error('Syntaxe : toggle <email>');
      const row = db
        .prepare('SELECT id, email, status FROM staff_accounts WHERE lower(email) = ?')
        .get(email.trim().toLowerCase());
      if (!row) throw new Error(`Compte introuvable : ${email}`);
      const next = row.status === 'Actif' ? 'Suspendu' : 'Actif';
      db.prepare('UPDATE staff_accounts SET status = ? WHERE id = ?').run(next, row.id);
      if (next !== 'Actif') {
        db.prepare('DELETE FROM sessions WHERE account_id = ?').run(row.id);
      }
      console.log(`✓ Statut de ${row.email} -> ${next}`);
      return;
    }

    throw new Error(`Commande inconnue : ${cmd}`);
  } finally {
    db.close();
  }
}

try {
  main();
} catch (err) {
  console.error('✕ Erreur manage-staff :', err.message);
  process.exit(1);
}
