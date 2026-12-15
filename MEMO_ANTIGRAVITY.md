# Mémo Pratique Google Antigravity — Fonction `@` & Sécurisation du Projet SIDI-CAM

Ce guide de référence rapide vous aide à piloter **Google Antigravity** avec précision sur le projet **SIDI-CAM** (**Master Design SARL** — *« Design your future »*) sans casser l'existant ni diluer le contexte.

---

## 1. Tableau de référence des mentions `@`

Dans la zone de message d'Antigravity, taper `@` insère une **puce (chip)** qui injecte directement la ressource ciblée dans le contexte de l'agent.

| Syntaxe | Action dans Antigravity | Usage recommandé au quotidien |
| :--- | :--- | :--- |
| **`@`** *(seul)* | Ouvre le menu racine (**Rules**, **Conversation**, fichiers récents). | Parcourir rapidement les catégories disponibles. |
| **`@<nom_fichier>`** | Recherche floue parmi les fichiers du projet et les **artefacts** (ex. `@flex`, `@plan`). | Cibler une modification chirurgicale sur 1 ou 2 fichiers précis. |
| **`@<nom_dossier>`** | Attache un dossier complet comme périmètre de travail. | Travailler sur un sous-ensemble isolé (ex. `@src/components/admin`). |
| **`@rules:`** | Liste et insère une règle globale ou locale (y compris les règles manuelles). | Imposer la charte graphique Master Design ou une checklist de contrôle. |
| **`@conversation:`** | Recherche dans l'historique de vos discussions et attache la conversation choisie. | Reprendre une décision d'architecture ou de tarification passée. |
| **`@<sous_agent>`** | Adresse directement le prompt à un sous-agent spécialisé (`browser`, `research`, etc.). | Lancer une vérification visuelle ou une analyse ciblée. |
| **Sélection + `Quote`** | Sélectionnez du texte dans une réponse puis cliquez sur **Quote** (`Ctrl + L` / `Ctrl + I`). | Corriger ou préciser un point précis d'un plan proposé par l'agent. |

### Raccourcis clavier dans le menu `@`
* **`↑` / `↓`** : Naviguer dans la liste de suggestions.
* **`Tab`** : Insérer le chemin sélectionné (et ouvrir le contenu s'il s'agit d'un dossier).
* **`Entrée`** *(ou clic)* : Valider la puce et ajouter un espace.
* **`Échap`** : Fermer la liste déroulante tout en conservant le texte saisi.
* **Bouton `+` (*Add Context*)** : Alternative à la souris via le menu **Mentions**.

---

## 2. Exemples de prompts prêts à l'emploi pour SIDI-CAM

### Modification chirurgicale d'un composant existant
> `Dans @FlexPlanModal.jsx, ajoute l'option "Étude géotechnique simplifiée (+25 000 FCFA)" et mets à jour le calcul du total en FCFA. Ne modifie aucun autre fichier.`

### Application stricte de la charte graphique Master Design
> `En respectant @rules:master-design, crée la vue d'administration dans @src/pages/AdminDashboard.jsx avec nos couleurs officielles (#042e38 bleu anthracite, #3d879b cyan foncé, #6e695e gris anthracite, #ffffff blanc) et sans jamais utiliser de fond noir ou vert.`

### Reprise d'une logique validée dans une session précédente
> `En t'appuyant sur les règles de calcul définies dans @conversation:simulateur-budget, mets à jour les coefficients Yaoundé/Douala vs villes secondaires dans @src/utils/budgetCalculator.js.`

---

## 3. Règles d'or pour éviter les hallucinations et régressions

1. **Un seul objectif par prompt :** Évitez de demander simultanément une refonte graphique, une modification de filtres et la création d'une nouvelle page.
2. **Cloisonner le périmètre :** Citez explicitement les fichiers à modifier via `@fichier` et précisez quels modules ne doivent pas être touchés (*Catalogue*, *FlexPlan*, *Simulateur*, *Panier*).
3. **Rester sélectif avec `@` :** N'attachez jamais tout le répertoire racine ni d'anciennes conversations obsolètes ; trop de contexte dilue la précision de l'agent.
4. **Sauvegarder avant chaque gros changement (Git) :**
   ```bash
   git add .
   git commit -m "Sauvegarde SIDI-CAM avant modification"
   ```
   En cas d'erreur ou de régression :
   ```bash
   git restore .
   ```
5. **Vérifier immédiatement en local :** Après chaque modification, rechargez `npm run dev`, contrôlez la console du navigateur (`F12`) et vérifiez l'affichage des montants en **FCFA** ainsi que le respect de la charte **Master Design**.

---

## 4. Rappel Charte Graphique Master Design (Invariant)

* **Couleurs autorisées :**
  * Bleu anthracite : `#042e38`
  * Cyan foncé : `#3d879b`
  * Gris anthracite : `#6e695e`
  * Gris neutre : `#939598`
  * Texte sombre : `#333334`
  * Blanc : `#ffffff`
* **Interdictions strictes :** Aucun fond noir pur ni fond vert derrière le logo ou dans les conteneurs principaux.
* **Typographies :** `Oswald Stencil` (titres et badges techniques) et `Artifakt Element` (corps de texte et interfaces, avec repli sans-serif).
* **Monnaie & Normes :** Tous les prix en **FCFA (XAF)** ; mentions de conformité **ONIGC**, normes **CEMAC / Eurocodes / CCTG / DTU** et valorisation des matériaux locaux (**BTC**, pierre de taille, bois local, bambou).