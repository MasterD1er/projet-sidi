# Mémo Pratique Google Antigravity — Commandes Slash (`/`) & Workflows SIDI-CAM

Ce mémo de référence vous permet d'exploiter les commandes à barre oblique (`/`) dans la zone de saisie de **Google Antigravity** pour cadrer le développement de **SIDI-CAM** (**Master Design SARL** — *« Design your future »*) et sécuriser chaque itération.

---

## 1. Tableau de référence des commandes `/`

Taper `/` dans la zone de message d'Antigravity ouvre le menu des commandes rapides et de vos **workflows** enregistrés dans `.agents/workflows/` (projet) ou `~/.gemini/antigravity/global_workflows/` (global).

| Commande `/` | Action dans Antigravity | Usage recommandé sur SIDI-CAM |
| :--- | :--- | :--- |
| **`/`** *(seul)* | Affiche la liste interactive des commandes natives et des workflows personnalisés disponibles. | Parcourir vos raccourcis sans mémoriser leur nom exact. |
| **`/plan`** *(ou mode Planning)* | Demande à l'agent d'établir un **plan d'implémentation détaillé** avant de modifier le moindre fichier. | **Indispensable** avant de lancer un gros chantier (ex. Back-Office admin ou Vérificateur Mairie). |
| **`/browser`** *(ou sous-agent navigateur)* | Active l'agent navigateur pour ouvrir votre serveur local (`localhost`), cliquer et contrôler le rendu visuel. | Tester en conditions réelles les filtres du catalogue, **FlexPlan**, le simulateur en **FCFA** et la charte Master Design. |
| **`/clear` / `/new`** *(selon l'interface éditeur/CLI)* | Démarre une nouvelle conversation vierge afin d'évacuer un historique devenu trop long. | Changer de module (ex. passer du Catalogue client au Back-Office) sans risque de confusion de contexte. |
| **`/<nom-workflow>`** *(ex. `/audit-sidi`)* | Déclenche une procédure pas-à-pas enregistrée dans `.agents/workflows/<nom-workflow>.md`. | Automatiser vos contrôles répétitifs : respect de la charte `#042e38` / `#3d879b`, devis en **FCFA**, contrôle avant `git commit`. |

*(Remarque : vous pouvez combiner dans un même prompt une commande `/`, une règle `@rules:master-design` et un fichier ciblé `@nom_fichier`.)*

---

## 2. Exemples concrets prêts à copier-coller pour SIDI-CAM

### Cadrer l'architecture avant de coder (`/plan`)
> `/plan En appliquant @rules:master-design, détaille les fichiers à créer pour l'interface administrateur SIDI-CAM sans modifier le catalogue public ni le simulateur budgétaire existants.`

### Vérifier visuellement le rendu et les interactions (`/browser`)
> `/browser Ouvre http://localhost:5173, teste le filtrage des plans en BTC et le calcul d'une option FlexPlan en FCFA, puis confirme qu'aucun fond noir ou vert interdit n'est présent.`

### Lancer un contrôle qualité personnalisé (`/audit-sidi`)
> `/audit-sidi Contrôle @src/components/BudgetSimulator.jsx et @src/components/FlexPlanModal.jsx avant que j'enregistre mon commit Git.`

---

## 3. Créer vos propres commandes `/` (Workflows)

Tout fichier Markdown placé dans le dossier **`.agents/workflows/`** de votre projet devient automatiquement une commande `/` dans Antigravity.

### Exemple de structure pour `.agents/workflows/audit-sidi.md`
```markdown
---
description: Audit de conformité Master Design & SIDI-CAM avant commit Git
---

1. Vérifie les fichiers modifiés au regard de @rules:master-design.
2. Contrôle que la palette respecte strictement `#042e38`, `#3d879b`, `#6e695e`, `#939598`, `#333334` et `#ffffff` (aucun fond noir pur ni vert).
3. Vérifie que tous les montants sont bien affichés en **FCFA** et que les mentions **ONIGC**, **BTC** et **FlexPlan** sont cohérentes.
4. Liste uniquement les anomalies détectées et propose une correction chirurgicale sans réécrire les composants sains.
```

---

## 4. Routine quotidienne recommandée (Zéro régression)

1. **Sauvegarder l'état sain :** `git add . && git commit -m "Point sain SIDI-CAM"`
2. **Planifier avant d'agir :** Utiliser `/plan` + `@rules:master-design` + `@fichier_cible` pour valider la liste des fichiers touchés.
3. **Exécuter & Tester :** Appliquer la modification puis vérifier avec `/browser` (ou `npm run dev` + console `F12`).
4. **En cas d'erreur :** Restaurer immédiatement avec `git restore .` et reformuler le prompt sur un périmètre plus étroit.