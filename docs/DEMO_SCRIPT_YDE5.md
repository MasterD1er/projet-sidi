# Script de Démonstration Clé en Main (8 à 10 minutes) — `SIDI-CAM` × Mairie de Yaoundé 5e

**Porteur du projet :** Master Design SARL — Yaoundé, Cameroun (*Design your future*)  
**Public cible :** Monsieur le Maire, Secrétaire Général, Chef de Service Technique / Urbanisme & Agents du guichet Permis de Bâtir (Mairie de Yaoundé 5e)

---

## 0. Préparation 5 minutes avant l'entrée en salle

1. Lancer le serveur local (100 % autonome, fonctionne même **sans connexion Internet** en salle) :
   ```bash
   node server.js
   ```
2. Vérifier que `/api/health` répond (`http://127.0.0.1:3000/api/health`).
3. Préparer **3 onglets** dans le navigateur (en plein écran, zoom 100 %) :
   - **Onglet 1** : `http://127.0.0.1:3000/` (Catalogue public `SIDI-CAM`)
   - **Onglet 2** : `http://127.0.0.1:3000/verify` (Portail public `Vérificateur Mairie`)
   - **Onglet 3** : `http://127.0.0.1:3000/admin.html` (Connexion `Agent Mairie — Yaoundé 5e`)
4. *(Effet « waouh » recommandé)* : imprimer à l'avance **1 feuille A4** du certificat `MD-MIMB-001` (Mimboman) depuis `http://127.0.0.1:3000/verify.html?qr=SIDI-QR-2026-0128&print=1` pour la poser sur la table devant le Chef du Service Technique.

---

## 1. Ouverture — Le constat terrain (1 min · Onglet 1 : `/`)

**Message clé à dire :**
> « Aujourd'hui, à Yaoundé, la majorité des constructions individuelles démarrent sans dossier technique complet ni visa professionnel, ce qui entraîne deux problèmes majeurs : des surcoûts de 20 à 35 % pour les citoyens et une multiplication de dossiers non conformes ou falsifiés au guichet du permis de bâtir. **Master Design SARL** a conçu **`SIDI-CAM`** pour démocratiser des dossiers complets certifiés **`validation ONIGC`** et **`validation ONAC`**, et offrir à la Mairie un contrôle instantané par QR Code grâce au **`Vérificateur Mairie`**. »

**Actions à l'écran :**
- Faire défiler doucement le Hero et arriver sur les **3 dossiers réels Master Design SARL en tête de catalogue** :
  1. `MD-HOH-001` — *House on the Hill* (`195 m²`, `150 000 FCFA ≈ 250 USD`)
  2. `MD-MIMB-001` — *Villa Bioclimatique MAETUR Mimboman (R+1)* (`266,3 m²`, `65 250 FCFA ≈ 109 USD`) — **souligner que Mimboman est sur le bassin immédiat de Yaoundé 4/5 !**
  3. `MD-ODZA PM-001` — *Villa Bioclimatique Odza* (`178 m²`, `55 000 FCFA ≈ 92 USD`)

---

## 2. Parcours Citoyen : Fiche réelle, `FlexPlan` & Simulateur budgétaire (2 min · Onglet 1)

**Actions à l'écran :**
1. Cliquer sur **`MD-MIMB-001` (*Villa Bioclimatique MAETUR Mimboman*)** (`/plan.html?id=MD-MIMB-001`).
2. Montrer la galerie 3D, les plans de distribution RDC/Étage et les badges **`validation ONIGC`** & **`validation ONAC`**.
3. Montrer le **DQE réel calibré sur le marché de Yaoundé** (Gros Œuvre chiffré `29 808 570 FCFA ≈ 49 681 USD`, 700 sacs ciment, briquettes MIPROMALO & agglos) et le **simulateur budgétaire par zone**.
4. Cocher rapidement une option **`FlexPlan`** (ex. *Adaptation au sol / fondation `+20 000 FCFA ≈ 33 USD`*) pour montrer que le citoyen peut adapter un plan-type à la pente ou aux dimensions réelles de son titre foncier.

**Message clé :**
> « Un dossier complet coûte ici **65 250 FCFA (≈ 109 USD)** au lieu de plusieurs centaines de milliers de FCFA. L'usager n'a plus aucune excuse pour construire sans plans visés. »

---

## 3. Paiement FCFA, Téléchargement sécurisé & Certificat QR (2 min · Onglet 1)

**Actions à l'écran :**
1. Ajouter **`MD-HOH-001`** (ou **`MD-MIMB-001`**) au panier en **Pack standard** (sans option `FlexPlan`), ouvrir le panier et lancer la commande (ex. client *« M. Test Pilote Ydé 5 »*, téléphone `+237 699 00 11 22`, ville *Yaoundé*).
2. Sur la passerelle `payment.html` (mode **Sandbox Cameroun** avec MTN MoMo / Orange Money / Visa), cliquer sur **« ✓ Confirmer le paiement »**.
3. Montrer le **Reçu Officiel FCFA + USD** généré instantanément :
   - Les **liens de téléchargement sécurisés HMAC** immédiats vers vos vrais fichiers PDF / DWG / Note de calcul / DQE.
   - Le bandeau **Notifications client** (`Email` + `WhatsApp`) et le bouton **`Partager reçu WhatsApp ↗`**.
   - Cliquer sur **`Certificat & QR Mairie ↗`** → ouvre directement la fiche certificat du dossier avec son **vrai QR Code ISO scannable** et son **empreinte SHA-256**.

---

## 4. Le cœur pour la Mairie : `Vérificateur Mairie` & Espace Agent Yaoundé 5e (3 min · Onglets 2 & 3)

### A. Contrôle public en 3 secondes (Onglet 2 : `/verify`)
- Montrer le certificat `SIDI-QR-2026-0128` (*Mimboman R+1*) :
  - Statut **`✓ Certificat Authentique`**, visas **`validation ONIGC`** et **`validation ONAC`**, nom et numéro d'ordre du signataire, normes CEMAC, caractéristiques techniques et bandeau **Traçabilité Municipale**.
- Cliquer sur **« Imprimer / Enregistrer le Certificat PDF »** (ou montrer la feuille A4 déjà imprimée) avec l'encadré **« Visa / Cachet Service Urbanisme »** conçu pour le dossier physique de permis de bâtir.
- Tester volontairement un faux code (ex. `SIDI-QR-FAUX-999`) pour montrer le rejet immédiat **`✕ RÉFÉRENCE NON RECONNUE`**.

### B. Guichet privé **Agent Mairie — Yaoundé 5e** & Anti-Fraude (Onglet 3 : `/admin.html`)
1. Cliquer sur **`Agent Mairie — Yaoundé 5e (Pilote)`** (`urbanisme@yde5.cm` / `Yde5Mairie2026!`) et se connecter.
2. Faire remarquer la **séparation stricte des accès (RBAC)** : l'agent municipal n'a accès qu'à son espace dédié **`SIDI-CAM MAIRIE · Vérificateur Mairie`** (zéro donnée commerciale ou privée client exposée).
3. Cliquer sur **`Tester CMD-2026-841`** :
   - Montrer le rattachement au maître d'ouvrage (*M. Rodrigue Mbarga*), les options `FlexPlan` et surtout le bandeau **`⚠ Traçabilité anti-réutilisation`** qui alerte la mairie si un même dossier payé une fois est réutilisé sur un autre permis de bâtir !
4. **Enregistrer un contrôle en direct devant eux** :
   - Cliquer sur **`Mimboman R+1`** (ou la commande créée à l'étape 3), saisir un numéro de permis test (ex. `PB-YDE5-2026-030`), choisir `Conforme`, cliquer **`✓ Enregistrer ce contrôle`**.
   - Montrer le compteur KPI qui s'incrémente en direct, la ligne qui apparaît dans le **Journal d'audit horodaté**, et le bouton **`⬇ Exporter le journal (CSV)`** prêt pour les statistiques mensuelles du Maire.

---

## 5. Clôture & Proposition de Pilote (1–2 min)

**Message clé :**
> « Ce que vous venez de voir fonctionne déjà de bout en bout. Notre proposition est simple : lancer avec la **Mairie de Yaoundé 5e** une **phase pilote sans coût d'infrastructure de 60 à 90 jours** sur 10 à 20 dossiers de permis de bâtir, avec 2 à 3 comptes agents techniques formés en 30 minutes, afin de mesurer concrètement le gain de temps au guichet et la réduction des dossiers non conformes. »

---

## 6. Réponses rapides aux questions probables en salle

| Question fréquente | Réponse prête |
| :--- | :--- |
| **Et si Internet coupe à la Mairie ?** | Les certificats papier portent l'empreinte SHA-256 et les visas signés ; dès retour réseau (même 3G/4G sur smartphone), le scan QR vérifie en < 2 secondes. |
| **Un usager peut-il photocopier un plan pour 5 permis différents ?** | Non : le QR Code est rattaché à la **référence commande + maître d'ouvrage**, et le `Vérificateur Mairie` déclenche automatiquement une **alerte anti-réutilisation** dès qu'une commande est présentée sur un second numéro de permis. |
| **Qui porte la responsabilité technique des plans ?** | Chaque dossier indique nominativement le signataire inscrit (`validation ONIGC` / `validation ONAC`) et Master Design SARL assure le suivi des adaptations `FlexPlan`. |
| **Quel est le coût pour la Mairie pendant le pilote ?** | **0 FCFA (≈ 0 USD)** d'investissement logiciel pendant la phase pilote de 60–90 jours ; Master Design SARL héberge la plateforme en HTTPS et assure l'assistance technique. |
