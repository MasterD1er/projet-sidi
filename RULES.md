# RULES.md — Règles Métier & Charte Graphique Verrouillées (`SIDI-CAM`)

**Master Design SARL — Yaoundé, Cameroun (`Design your future`)**

Ce document constitue le référentiel impératif du dépôt `sidi-cam`. Toute évolution de code, d'interface, de données ou de contenu doit respecter strictement les règles ci-dessous.

---

## 1. Charte Graphique & Palette Officielle Exacte

Seule la palette officielle Master Design SARL est autorisée :

| Rôle | Code Hex | Usage autorisé |
| :--- | :---: | :--- |
| **Bleu anthracite** | `#042e38` | Surface sombre principale (en-têtes, hero, cartes de synthèse, footer, boutons secondaires, titres principaux) |
| **Cyan foncé** | `#3d879b` | Couleur d'accent unique (CTA principaux, liens actifs, badges de validation/succès, bordures d'emphase) |
| **Gris anthracite chaud** | `#6e695e` | Textes secondaires, sous-titres, métadonnées, légendes |
| **Gris neutre** | `#939598` | Bordures subtiles, textes tertiaires, mentions d'appui |
| **Texte / surface sombre** | `#333334` | Corps de texte principal sur fond clair |
| **Blanc pur** | `#ffffff` | Fonds principaux, cartes, texte et éléments contrastés sur `#042e38` |

### Interdictions strictes
- **Interdiction absolue des fonds noirs** : aucun `#000000`, `#000`, `bg-black`, `rgb(0, 0, 0)` ni `rgba(0, 0, 0, ...)` en fond ou surface. Toute surface sombre doit utiliser `#042e38` ou `#333334` (et les ombres dérivent de `rgba(4, 46, 56, ...)`).
- **Interdiction absolue des fonds verts** : aucun fond vert ou émeraude (`bg-green-*`, `bg-emerald-*`, `bg-lime-*`, `bg-teal-*`, `#ecfdf5`, `#10b981`, `#065f46`, etc.). Les états de confirmation, paiement validé, connexion active ou certification utilisent exclusivement `#3d879b`, `#042e38` et `#ffffff`.
- **Logo circulaire Master Design SARL** : posé exclusivement sur fond `#ffffff` ou `#042e38`.

---

## 2. Règle Monétaire (`FCFA` + `USD` complémentaire)

- **Devise principale obligatoire : `FCFA` (XAF)**.
- **Emphase visuelle renforcée** : tout tarif, budget estimatif, sous-total, option ou reçu affiche le montant en `FCFA` avec la typographie dominante (police display/gras, taille supérieure, contraste maximal).
- **Zone dédiée immuable** : le bloc ou span principal d'un prix reste **toujours en `FCFA`** et ne doit jamais être remplacé ou masqué par une autre devise.
- **Équivalent complémentaire en dollar (`USD`)** : l'équivalent indicatif en `USD` (ex. `≈ 167 USD`) doit apparaître **à côté du prix en `FCFA`** dans un style secondaire discret (taille réduite, contraste atténué).
- **Mentions complémentaires** : il n'y a pas d'interdiction absolue de mentionner l'euro ou le dollar en information complémentaire, tant que `FCFA` reste la devise principale immuable.
- **Source de calcul unique** : le taux de conversion (`FCFA_PER_USD`) et les formateurs (`formatFCFA`, `formatUSD`, `renderDualPriceHtml`, etc.) sont centralisés exclusivement dans `src/config/pricing.js`.

---

## 3. Noms Exacts Figés des 5 Modules

Les 5 intitulés suivants sont **verrouillés** (orthographe, accents et casse exacts) dans tout le code, les interfaces Front-Office/Back-Office et la documentation :

1. `SIDI-CAM`
2. `FlexPlan`
3. `Vérificateur Mairie`
4. `validation ONIGC`
5. `validation ONAC`

Ne jamais renommer, abréger arbitrairement ou altérer ces 5 dénominations (par exemple ne pas écrire « Flex Plan », « Verif Mairie », etc.).

---

## 4. Centralisation des Données & Interdiction du Codage en Dur

L'application repose sur une architecture légère Node.js + SQLite + Front/Admin sans bundler. Les modules universels (UMD : utilisables via `require()` côté serveur et `<script>` côté navigateur) servent de **source de vérité unique** :

- **`src/config/pricing.js`** :
  - Palette officielle & constantes des 5 modules figés (`BRAND_PALETTE`, `MODULE_NAMES`).
  - Configuration monétaire (`CURRENCY`, taux `FCFA_PER_USD`, formateurs `FCFA` + `USD`).
  - Référentiel matériaux & coefficients de zones camerounais (`DEFAULT_PRICING`).
  - Paramètres du simulateur budgétaire (`SIMULATOR_DEFAULTS`, `computeSimulatorConfig`).
  - Options tarifaires `FlexPlan` par défaut (`FLEXPLAN_OPTIONS`, bornes min/max).
  - Paliers de l'Offre Pro / B2B (`PRO_B2B_TIERS`), canaux de paiement (`PAYMENT_CHANNELS`), bornes des filtres catalogue (`CATALOG_FILTER_BOUNDS`).
- **`src/data/plansData.js`** :
  - Référentiel des ingénieurs et architectes validateurs (`validation ONIGC` / `validation ONAC`).
  - Taxonomie : `TYPOLOGIES`, `MATERIAL_TAGS`, `BIOCLIMATIC_CHOICES`, `NORMS_CHOICES`, `ORDER_STATUSES`, `LEAD_STATUSES`.
  - Catalogue maître des modèles (`SEED_PROJECTS`), fabrique de nouveau projet (`createBlankProject`) et jeux initiaux (`SEED_ORDERS`, `SEED_USERS`, `SEED_LEADS`).

**Interdit** : dupliquer des listes de plans, des prix unitaires, des tarifs `FlexPlan`, des taux de change ou des constantes métier directement dans `backend/db.js`, `js/*.js`, `admin/*.js` ou les fichiers HTML.

---

## 5. Vérification Obligatoire Avant Commit

Avant tout commit sur `sidi-cam` :
1. Vérifier que le serveur démarre sans erreur (`node server.js`) et répond sur `/api/health`.
2. Effectuer une vérification visuelle et de la console navigateur (0 erreur JS, 0 erreur réseau/404) sur :
   - `/` (Catalogue, `FlexPlan`, Simulateur, Offre Pro / B2B, Panier)
   - `/plan.html?id=MD-BTC-115` (Fiche détail)
   - `/payment.html` (Passerelle / Reçu)
   - `/admin.html` (Back-Office, `Vérificateur Mairie`, `validation ONIGC` & `validation ONAC`)
3. Contrôler l'absence totale de fonds noirs ou verts et la présence du duo `FCFA` (principal) + `USD` (complément) sur tous les prix.
