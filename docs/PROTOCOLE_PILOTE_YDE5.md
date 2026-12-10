# Fiche de Protocole Pilote Institutionnel — `SIDI-CAM` × Mairie de Yaoundé 5e

**Émetteur :** Master Design SARL — Yaoundé, Cameroun (*RC/YAE/2018/1876 · Carrefour Collège Père Monti, Awae · Design your future*)  
**Collectivité partenaire envisagée :** Commune d'Arrondissement de Yaoundé 5e — Service Technique / Urbanisme  
**Objet :** Expérimentation du dispositif numérique d'authentification des dossiers techniques de permis de bâtir (`SIDI-CAM` · `Vérificateur Mairie` · `validation ONIGC` & `validation ONAC`)

---

## 1. Contexte & Objectifs du Pilote

Dans le cadre de l'amélioration de la qualité urbaine, de la sécurité des constructions et de la modernisation du guichet du permis de bâtir à Yaoundé 5e, Master Design SARL propose d'expérimenter gratuitement la plateforme **`SIDI-CAM`** sur un périmètre maîtrisé.

**Objectifs opérationnels :**
1. **Accélérer le contrôle technique** des dossiers de permis de bâtir présentés au guichet (vérification par scan QR en moins de 30 secondes).
2. **Lutter contre les dossiers falsifiés ou non visés** en garantissant la traçabilité des visas **`validation ONIGC`** et **`validation ONAC`**, et la détection de réutilisation d'un même plan sur plusieurs parcelles.
3. **Favoriser l'accès des citoyens à des plans bioclimatiques conformes** (valorisant BTC, briquettes MIPROMALO, pierre et bois local) avec DQE chiffré en `FCFA` (et équivalent `USD`) et adaptations **`FlexPlan`**.

---

## 2. Périmètre, Durée & Volume Cible

| Paramètre | Cadrage proposé |
| :--- | :--- |
| **Durée du pilote** | **60 à 90 jours calendaires** (avec point d'étape à J+30 et bilan final à J+90) |
| **Volume cible** | **10 à 20 dossiers tests** (constructions individuelles plain-pied / R+1 et petits collectifs de l'arrondissement) |
| **Utilisateurs Mairie** | **2 à 3 agents** du Service Technique / Urbanisme dotés de comptes individuels nominatifs (rôle dédié `mairie`) |
| **Outils mis à disposition** | Portail public `Vérificateur Mairie` (HTTPS + QR Code ISO), espace privé Agent Mairie (journal d'audit horodaté + alerte anti-réutilisation + export CSV mensuel), bibliothèque initiale de plans-types réels Master Design SARL |
| **Coût pour la Mairie** | **0 FCFA (≈ 0 USD)** pendant toute la durée du pilote (hébergement, formation et support pris en charge par Master Design SARL) |

---

## 3. Engagements Respectifs

### A. Engagements de Master Design SARL
- Mettre en ligne et maintenir l'environnement pilote sécurisé en **HTTPS** avec sauvegardes automatiques quotidiennes.
- Créer les comptes nominatifs des agents désignés par la Mairie de Yaoundé 5e et dispenser une **formation pratique de 30 minutes** sur site.
- Fournir des dossiers complets comportant systématiquement : plans cotés, DQE chiffré en `FCFA` (avec équivalent `USD`), visas **`validation ONIGC`** / **`validation ONAC`** et **fiche Certificat QR imprimable** pour le dossier papier.
- Assurer un support technique réactif (délai de réponse < 24h ouvrées) et produire le **rapport d'évaluation de fin de pilote** remis à Monsieur le Maire.

### B. Engagements de la Mairie de Yaoundé 5e
- Désigner un **point focal** au Service Technique / Urbanisme et 2 à 3 agents participants.
- Tester le **`Vérificateur Mairie`** sur les dossiers pilotes présentés au guichet en enregistrant le numéro de permis, le verdict (*Conforme*, *Réserve technique*, *Anomalie / Rejet*) et les observations utiles.
- Partager un retour d'expérience qualitatif à J+30 et J+90 pour ajuster l'ergonomie aux pratiques réelles du service.
- *Clause de souveraineté* : la Mairie reste **entièrement souveraine** dans l'instruction et la délivrance des permis de bâtir ; `SIDI-CAM` intervient exclusivement comme outil d'aide à l'authentification technique.

---

## 4. Indicateurs de Succès du Pilote (KPIs mesurés automatiquement)

| Indicateur | Cible pilote | Source de mesure |
| :--- | :---: | :--- |
| **Temps moyen de vérification d'un dossier au guichet** | `< 1 minute` | Mesure terrain / horodatage `Vérificateur Mairie` |
| **Taux de dossiers pilotes avec visas vérifiés (`validation ONIGC` / `validation ONAC`)** | `100 %` | Journal d'audit SQLite + Export CSV |
| **Détection des doublons / réutilisations de commandes** | `100 % détectés` | Alerte anti-réutilisation automatique |
| **Satisfaction des agents municipaux & usagers** | `≥ 80 %` | Questionnaire court à J+90 |

---

## 5. Planning de Déploiement Rapide (4 semaines)

1. **Semaine 1 — Cadrage & Accord pilote** : validation de la présente fiche, désignation des 2–3 agents et activation de leurs comptes HTTPS.
2. **Semaine 2 — Formation & Lancement** : session pratique de 30 min à la Mairie de Yaoundé 5e, premiers scans QR en conditions réelles.
3. **Semaines 3 à 8 — Exécution & Suivi** : enregistrement des contrôles au fil de l'eau, export CSV mensuel et ajustements mineurs éventuels.
4. **Semaine 12 — Bilan & Passage à l'échelle** : présentation des résultats au Maire et décision sur une convention annuelle communale (et extension éventuelle à une bibliothèque de plans-types communaux).

---

### Contacts & Signatures (pour accord de principe pilote)

| Pour **Master Design SARL** | Pour la **Mairie de Yaoundé 5e** |
| :--- | :--- |
| **M. Jean Paul MBENG** — Directeur Général | Nom & Fonction : ___________________________ |
| Tél. : +237 699 048 083 / +237 674 490 215 | Service : Urbanisme / Service Technique |
| E-mail : contact@masterdesign1.com | Date & Cachet : ____________________________ |
| Signature : _______________________________ | Signature : ________________________________ |
