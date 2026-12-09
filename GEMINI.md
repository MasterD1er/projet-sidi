# GEMINI.md — Instructions Opérationnelles pour l'Agent IA (`sidi-cam`)

Tu travailles sur le dépôt **`sidi-cam`** du projet **SIDI** porté par **Master Design SARL** (Yaoundé, Cameroun — *Design your future*).

Avant toute modification, lis et applique strictement **[RULES.md](./RULES.md)**. Les règles ci-dessous sont **non négociables**.

---

## 1. Règles Non Négociables (Verrouillées)

### A. Charte graphique officielle
- **Palette stricte** : `#042e38`, `#3d879b`, `#6e695e`, `#939598`, `#333334`, `#ffffff`.
- **INTERDICTION STRICTE DES FONDS NOIRS** : ne jamais utiliser `#000`, `#000000`, `bg-black` ou `rgba(0,0,0,...)`. Utiliser `#042e38` ou `#333334`.
- **INTERDICTION STRICTE DES FONDS VERTS** : ne jamais utiliser `bg-green-*`, `bg-emerald-*`, `bg-lime-*`, `bg-teal-*`, `#10b981`, `#ecfdf5`, etc. Les indicateurs de succès/validation/paiement confirmé doivent utiliser `#3d879b`, `#042e38` et `#ffffff`.

### B. Devise `FCFA` + équivalent `USD`
- **`FCFA`** est toujours la devise principale, avec une **emphase visuelle supérieure** et une **zone dédiée immuable** (jamais remplacée par une autre devise).
- L'**équivalent `USD`** (ex. `≈ 167 USD`) doit apparaître en complément **à côté** de chaque prix en `FCFA`.
- Utiliser systématiquement les helpers de `src/config/pricing.js` (`formatFCFA`, `formatUSD`, `formatDualPriceText`, `renderPriceHtml`, etc.). Ne jamais recoder de formateur ou de taux de conversion en dur.

### C. Noms exacts figés des 5 modules
Respecter scrupuleusement l'orthographe et la casse exactes :
1. `SIDI-CAM`
2. `FlexPlan`
3. `Vérificateur Mairie`
4. `validation ONIGC`
5. `validation ONAC`

---

## 2. Architecture & Sources de Vérité Uniques

- **Backend** : `server.js` (HTTP natif Node.js), `backend/db.js` (`node:sqlite`), `backend/auth.js`, `backend/payments.js`.
- **Configuration & Tarification centralisées** : `src/config/pricing.js` (module universel UMD chargé à la fois par Node.js et par les pages HTML).
- **Données Catalogue & Constantes Métier centralisées** : `src/data/plansData.js` (module universel UMD chargé à la fois par Node.js et par les pages HTML).
- **Front-Office** : `index.html`, `plan.html`, `payment.html`, `js/*.js`, `styles/*.css`.
- **Back-Office** : `admin.html`, `admin/app.js`, `admin/data.js`, `admin/components/*.js`, `admin/admin.css`.

### Règles de développement
- **Zéro valeur codée en dur** : tout nouveau plan, prix matériau, zone géographique, option `FlexPlan`, palier B2B, taux `USD` ou constante de module doit être ajouté ou modifié uniquement dans `src/config/pricing.js` ou `src/data/plansData.js`.
- Ne jamais réintroduire de copie statique des plans ou des tarifs dans `backend/db.js`, `js/data.js` ou `admin/data.js`.
- Maintenir la compatibilité zero-build (pas d'étape webpack/vite requise pour démarrer `node server.js`).

---

## 3. Protocole de Contrôle Avant Commit

Avant chaque commit ou livraison :
1. Lancer `node server.js` et vérifier `/api/health`.
2. Effectuer une **vérification visuelle et de la console navigateur** sur `/`, `/plan.html?id=MD-BTC-115`, `/payment.html` et `/admin.html`.
3. Vérifier l'absence de :
   - erreurs console JS ou requêtes HTTP en échec (`4xx`/`5xx`),
   - fonds noirs ou fonds verts dans le CSS/HTML/composants,
   - prix affichés sans zone principale `FCFA` + équivalent `USD`,
   - valeurs de prix ou plans codées en dur en dehors de `src/config/pricing.js` et `src/data/plansData.js`.
