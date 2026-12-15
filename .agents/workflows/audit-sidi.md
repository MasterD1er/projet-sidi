## description: Audit de conformité Master Design & SIDI-CAM avant commit Git

1. Analyse les fichiers ciblés dans le prompt (ou les derniers fichiers modifiés) au regard des règles définies dans @rules:master-design.

2. **Contrôle Charte Graphique Master Design :**

   * Vérifie que les couleurs utilisées proviennent exclusivement de la palette officielle : `#042e38` (bleu anthracite), `#3d879b` (cyan foncé), `#6e695e` (gris anthracite), `#939598` (gris neutre), `#333334` (sombre) et `#ffffff` (blanc).

   * Signale toute présence interdite de fond noir pur (`#000000`, `bg-black`) ou de couleur verte sur les conteneurs ou autour du logo.

   * Vérifie l'utilisation des typographies `Oswald Stencil` (titres/badges) et `Artifakt Element` (corps/interfaces).

3. **Contrôle Métier & Données SIDI-CAM :**

   * Vérifie que tous les prix, tarifs *FlexPlan* (`5 000` à `25 000 FCFA`), packs techniques (`100 000 FCFA`, `40 000 FCFA`, `35 000 FCFA/mois`) et estimations du simulateur sont bien exprimés en **FCFA** (et dollars).

   * Vérifie la cohérence des mentions techniques : validation **ONIGC**, normes **CEMAC / Eurocodes / CCTG / DTU**, et valorisation des matériaux locaux (**BTC**, pierre de taille, bois local, bambou).

4. **Contrôle de Non-Régression :**

   * Vérifie qu'aucun composant déjà validé (Catalogue, Filtres, *FlexPlan*, Simulateur budgétaire, Panier) n'a été altéré involontairement et qu'aucune erreur de syntaxe ou d'import n'a été introduite.

5. **Rapport d'audit :**

   * Présente un bilan concis (*Conforme* ou *Anomalies détectées*) et, le cas échéant, propose uniquement des corrections chirurgicales ciblées sans réécrire l'ensemble des fichiers.