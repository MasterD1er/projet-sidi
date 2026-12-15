## trigger: manual
description: Règles graphiques, techniques et métier officielles de Master Design SARL pour le projet SIDI-CAM.

# Règles du Projet SIDI-CAM — Master Design SARL ("Design your future")

Tu interviens sur la plateforme web **SIDI-CAM** (*Système d'Ingénierie Démocratisée et d'Urbanisme Numérique*), portée par **Master Design SARL** (Yaoundé, Cameroun). Tu dois respecter scrupuleusement l'ensemble des contraintes ci-dessous à chaque génération ou modification de code.

## 1. Charte Graphique & Identité Visuelle (Strict)

* **Palette de couleurs officielle :**

  * Bleu anthracite principal (fonds majeurs, titres) : `#042e38`

  * Cyan foncé / Sarcelle (accents, boutons d'action, éléments interactifs) : `#3d879b`

  * Gris anthracite (surfaces et aplats secondaires) : `#6e695e`

  * Gris neutre (bordures, textes secondaires) : `#939598`

  * Texte et surfaces sombres : `#333334`

  * Blanc pur (fonds principaux clairs, contrastes) : `#ffffff`

* **Interdictions visuelles absolues :**

  * **Ne jamais utiliser de fond noir pur (`#000000`) ni de couleur verte** derrière le logo Master Design ou comme thème dominant de l'interface.

  * Le logo circulaire Master Design (*« Design your future »*) doit toujours être affiché sur fond **blanc (`#ffffff`)** ou **bleu anthracite (`#042e38`)** en conservant ses proportions.

* **Typographies :**

  * Titres principaux, badges techniques et en-têtes : `Oswald Stencil` (avec repli sans-serif condensé).

  * Corps de texte, formulaires et données techniques : `Artifakt Element` (avec repli sans-serif propre).

## 2. Contexte Métier & Terminologie SIDI-CAM

* **Langue & Devise :** Interface intégralement en **français**. Tous les prix, estimations et totaux doivent être exprimés en **FCFA** (ex. `100 000 FCFA`, `40 000 FCFA`, `35 000 FCFA/mois`) et en dollar.

* **Modules officiels à préserver :**

  * **Catalogue de plans normés** (filtre par typologie, surface habitable en `m²`, emprise `L × l` en `m`, chambres, matériaux locaux et budget).

  * **FlexPlan** : service de modification à la carte des plans standards à tarif fixe et transparent (`5 000` à `25 000 FCFA` par composante : redistribution intérieure, adaptation au sol/fondation, façade, vues 3D).

  * **Simulateur budgétaire de chantier** : estimation réaliste avant travaux selon le système constructif et la localisation (*Yaoundé / Douala* vs *villes secondaires*).

  * **Vérificateur Mairie & QR Code** : authentification technique et administrative des dossiers pour le Permis de Bâtir.

* **Ancrage technique & local :**

  * Valoriser systématiquement les matériaux locaux et l'approche bioclimatique : **Briques de Terre Compressée (BTC)**, pierre de taille, bois local, bambou et ventilation naturelle traversante.

  * Mentionner la conformité réglementaire : validation par des ingénieurs membres de l'**ONIGC** et respect des normes **Eurocodes / CCTG / DTU / zone CEMAC**.

## 3. Règles d'Ingénierie Logicielle & Protection de l'Existant

* **Modifications chirurgicales :** Ne modifie que les fichiers explicitement demandés dans le prompt. Ne supprime ni ne réécris jamais un composant déjà validé sans consigne explicite.

* **Centralisation des données :** Conserve les données de plans, les grilles tarifaires et les paramètres du simulateur dans des fichiers dédiés (`src/data/` ou `src/config/`) plutôt que codés en dur dans les composants UI.

* **Qualité & Responsive :** Garantir un affichage fluide sur mobile et desktop, sans erreurs de console ni rupture des états existants (filtres, panier, calcul dynamique *FlexPlan*).