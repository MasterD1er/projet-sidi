# Guide de Déploiement HTTPS & Sauvegardes — `SIDI-CAM` (Phase Pilote Mairie de Yaoundé 5e)

**Master Design SARL — Yaoundé, Cameroun (*Design your future*)**

Ce guide permet de déployer `SIDI-CAM` sur un VPS Linux léger (Ubuntu 22.04 / 24.04 ou Debian 12, 1 vCPU / 1 Go RAM suffisent) avec **HTTPS automatique**, **durcissement production** et **sauvegardes quotidiennes**.

---

## 1. Prérequis serveur

- Node.js **v22+** (inclut `node:sqlite` natif — zéro `npm install` requis).
- Un sous-domaine DNS pointant (`A`) vers l'IP publique du VPS, par exemple : `sidicam.masterdesign1.com`.
- **Caddy** (recommandé : génère et renouvelle automatiquement le certificat HTTPS Let's Encrypt).

```bash
# Création de l'utilisateur applicatif et du dossier
sudo useradd --system --create-home --shell /usr/sbin/nologin sidicam
sudo mkdir -p /opt/sidi-cam
sudo chown -R sidicam:sidicam /opt/sidi-cam
```

---

## 2. Copier le dépôt & créer `.env`

```bash
# Cloner ou copier le projet dans /opt/sidi-cam
cd /opt/sidi-cam
cp .env.example .env
chmod 600 .env
```

Générer deux secrets aléatoires forts :

```bash
node -e "console.log('SIDICAM_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('PAYMENT_WEBHOOK_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
```

Éditer `/opt/sidi-cam/.env` et vérifier :
- `NODE_ENV=production`
- `PUBLIC_BASE_URL=https://sidicam.masterdesign1.com`
- `SIDICAM_ALLOW_DEMO_LOGIN=false` (masque automatiquement les boutons de test sur `/admin.html`)
- `SIDICAM_SECRET` et `PAYMENT_WEBHOOK_SECRET` renseignés.

---

## 3. Changer immédiatement les mots de passe par défaut & créer les comptes Agents Mairie

```bash
cd /opt/sidi-cam
# Lister les comptes existants
sudo -u sidicam npm run staff -- list

# Remplacer les mots de passe initiaux (minimum 10 caractères)
sudo -u sidicam npm run staff -- passwd admin@masterdesign.cm "VotreMotDePasseAdminFort!2026"
sudo -u sidicam npm run staff -- passwd etoundi@masterdesign.cm "VotreMotDePasseOnigcFort!2026"
sudo -u sidicam npm run staff -- passwd urbanisme@yde5.cm "VotreMotDePasseYde5Fort!2026"

# Ajouter un 2e agent municipal de Yaoundé 5e si besoin
sudo -u sidicam npm run staff -- add agent2@yde5.cm "Mme Claire Atangana" mairie "Mairie de Yaoundé 5e" "MotDePasseAgent2!2026"
```

---

## 4. Activer le service `systemd` & HTTPS Caddy

```bash
sudo cp /opt/sidi-cam/deploy/sidicam.service /etc/systemd/system/sidicam.service
sudo systemctl daemon-reload
sudo systemctl enable --now sidicam
sudo systemctl status sidicam

# Installer Caddyfile (adapter le nom de domaine)
sudo cp /opt/sidi-cam/deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Vérification immédiate :

```bash
curl -sS https://sidicam.masterdesign1.com/api/health
```

---

## 5. Sauvegardes automatiques quotidiennes & Restauration

### Test manuel (à chaud, sans couper le serveur)

```bash
cd /opt/sidi-cam
sudo -u sidicam npm run backup
```

Le script crée un dossier `backups/sidicam-backup-YYYYMMDD-HHMMSS/` contenant :
- `sidicam.db` (sauvegardé via SQLite `VACUUM INTO` et contrôlé par `PRAGMA integrity_check = ok`),
- `uploads/` (`public/` + `deliverables/`),
- `manifest.json`.

### Cron quotidien (tous les jours à 02h30, rétention 14 jours)

```bash
sudo crontab -u sidicam -e
# Ajouter la ligne suivante :
30 2 * * * cd /opt/sidi-cam && /usr/bin/node /opt/sidi-cam/scripts/backup.js >> /opt/sidi-cam/backups/backup.log 2>&1
```

### Procédure de restauration rapide

```bash
sudo systemctl stop sidicam
cp /opt/sidi-cam/backups/sidicam-backup-YYYYMMDD-HHMMSS/sidicam.db /opt/sidi-cam/data/sidicam.db
rm -f /opt/sidi-cam/data/sidicam.db-wal /opt/sidi-cam/data/sidicam.db-shm
cp -r /opt/sidi-cam/backups/sidicam-backup-YYYYMMDD-HHMMSS/uploads/. /opt/sidi-cam/uploads/
sudo chown -R sidicam:sidicam /opt/sidi-cam/data /opt/sidi-cam/uploads
sudo systemctl start sidicam
```

---

## 6. Liste de contrôle avant lancement pilote (Mairie de Yaoundé 5e)

1. `https://<votre-domaine>/api/health` retourne `"ok": true, "mode": "production"`.
2. `/admin.html` n'affiche plus aucun bouton de compte démo ; la connexion avec le nouveau mot de passe `urbanisme@yde5.cm` ouvre directement `Vérificateur Mairie`.
3. `https://<votre-domaine>/.env`, `/RULES.md` et `/server.js` retournent `403 Forbidden`.
4. **Test terrain 4G** : imprimer un certificat depuis `https://<votre-domaine>/verify.html?qr=SIDI-QR-2026-0128`, scanner le QR Code avec un smartphone en 4G et confirmer l'ouverture instantanée du certificat authentifié.
