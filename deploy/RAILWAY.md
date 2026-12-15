# Déploiement gratuit du MVP `SIDI-CAM` sur Railway (sans carte bancaire)

Cette configuration permet de déployer `SIDI-CAM` (`Node.js 22` + `node:sqlite` + `uploads/`) sur **Railway** gratuitement, sans carte bancaire et sans gérer de serveur.

---

## 1. Fichiers ajoutés pour Railway

- [`railway.json`](../railway.json) : commande de démarrage (`node server.js`) et healthcheck (`/api/health`).
- [`nixpacks.toml`](../nixpacks.toml) : force **Node.js 22** (requis par `node:sqlite`).
- [`deploy/.env.railway.example`](./.env.railway.example) : modèle des variables d'environnement prêtes à coller.

---

## 2. Étapes de déploiement (5 minutes)

1. **Pousser votre code sur GitHub** (dépôt privé ou public — `.env`, `data/*.db`, `uploads/` et `backups/` sont déjà exclus par `.gitignore`).
2. **Créer un compte Railway** sur [railway.com](https://railway.com) via **GitHub** (aucune carte bancaire requise).
3. Cliquer sur **New Project → Deploy from GitHub repo** et sélectionner votre dépôt `sidi-cam`.
4. **Ajouter le Volume persistant (0,5 Go gratuit)** :
   - Dans votre service Railway : onglet **Settings / Architecture → Add Volume** (ou clic droit sur le canevas → *Add Volume*).
   - Définir le **Mount Path** sur **`/data`**.
   - Grâce à `SIDICAM_DATA_DIR=/data/db` et `SIDICAM_UPLOADS_DIR=/data/uploads`, ce volume unique conserve votre base SQLite **et** tous vos plans PDF/DWG/images entre les redémarrages.
5. **Générer un domaine public HTTPS** :
   - Onglet **Settings → Networking → Generate Domain** (ex. `https://sidi-cam-production.up.railway.app`).
6. **Configurer les Variables d'environnement** :
   - Onglet **Variables → Raw Editor** : collez le contenu de [`deploy/.env.railway.example`](./.env.railway.example).
   - Remplacez `PUBLIC_BASE_URL` par votre URL `https://....up.railway.app`.
   - Remplacez `SIDICAM_SECRET` et `PAYMENT_WEBHOOK_SECRET` par deux chaînes aléatoires générées localement :
     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```
7. **Redéployer & changer le mot de passe Admin** :
   - Une fois le déploiement `Active` (healthcheck `/api/health` à `200 OK`), ouvrez le shell Railway (**Variables / Deployments → Shell**) ou lancez depuis le CLI Railway :
     ```bash
     npm run staff -- passwd admin@masterdesign.cm "VotreMotDePasseFort!2026"
     ```
   - Connectez-vous ensuite sur `https://votre-projet.up.railway.app/admin.html` et créez vos comptes validateurs `validation ONIGC` et `validation ONAC`.
