# SIDI-CAM — Système d'Ingénierie Démocratisée & Urbanisme Numérique

**Porté par Master Design SARL (Yaoundé, Cameroun)**  
*L'architecture certifiée et l'ingénierie de chantier accessibles à tous.*

---

## À propos du projet

**SIDI-CAM** est une plateforme PropTech et d'ingénierie numérique conçue pour démocratiser l'accès aux dossiers techniques de construction certifiés au Cameroun et en zone CEMAC. 

La plateforme met en relation les maîtres d'ouvrage (particuliers, promoteurs, collectivités) avec des plans architecturaux bioclimatiques prêts à bâtir, accompagnés de leurs études structurelles et financières complètes, tout en valorisant les matériaux locaux durables (BTC, pierre de taille, bois local, bambou).

---

## Fonctionnalités principales

* **Catalogue de plans certifiés :** Accès à des dossiers techniques complets comprenant les plans architecturaux, les notes de calcul conformes aux normes **ONIGC / CEMAC / Eurocodes** et le Devis Quantitatif & Estimatif (**DQE**) détaillé en FCFA.
* **FlexPlan (Personnalisation sur mesure) :** Module d'adaptation et de modification des plans selon les contraintes spécifiques du terrain et les besoins du client.
* **Simulateur de budget chantier :** Outil d'estimation rapide des coûts de construction permettant d'anticiper l'investissement et d'éviter les surcoûts.
* **Vérificateur Mairie :** Espace dédié à la vérification et à l'authentification des dossiers techniques pour faciliter l'instruction des permis de construire.
* **Offre Pro / B2B & Suivi de commande :** Espace professionnel, panier, gestion des paiements (`payment.html`), suivi de commande en ligne et assistant interactif (*Conseiller SIDI-CAM*).
* **Interface multilingue :** Support Français (`FR`) et Anglais (`EN`).

---

## Architecture du dépôt

```text
sidi-cam/
├── admin/          # Ressources et logique de l'interface d'administration
├── assets/         # Images, icônes, visuels et ressources graphiques
├── backend/        # Serveur API, logique métier et traitement des requêtes
├── data/           # Données structurées et configurations catalogue
├── deploy/         # Fichiers et scripts de déploiement
├── docs/           # Documentation technique et fonctionnelle
├── js/             # Scripts frontend interactifs (simulateur, FlexPlan, panier)
├── public/         # Fichiers statiques publics
├── scripts/        # Utilitaires d'automatisation
├── src/            # Code source modulaire
├── styles/         # Feuilles de style CSS
├── uploads/        # Répertoire de réception des fichiers (hors suivi Git)
├── index.html      # Page d'accueil principale
├── plan.html       # Fiche détaillée d'un dossier technique
├── payment.html    # Tunnel de paiement et validation de commande
├── admin.html      # Tableau de bord administrateur
├── package.json    # Dépendances et scripts Node.js
└── .env.example    # Modèle des variables d'environnement requises