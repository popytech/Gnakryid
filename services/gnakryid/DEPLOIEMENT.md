# Mise en service et retour arrière

**Aucun déploiement en production sans accord écrit.**

## Installation
1. Renseignez `infra/logto/.env` et `services/gnakryid/.env` (voir les `.env.example` ; clés : section « Poser les clés » du README), puis `npm run cles`.
2. `docker compose up -d` dans `infra/logto`.
3. `npm ci && npm run migrate && npm run build`, puis `npm run start` et `npm run worker`.
4. HTTPS obligatoire, sur une seule adresse (`infra/logto/nginx.conf.example`) : `PUBLIC_URL` (Logto) et `APP_URL` valent `https://id.gnakry.africa`, `OIDC_ISSUER` vaut `https://id.gnakry.africa/oidc`, `LOGTO_INTERNAL_URL` reste l'adresse locale de Logto. Ni Logto ni sa console d'administration ne sont publics. Les produits reçoivent `GNAKRY_ID_ISSUER` avec la nouvelle adresse (`.env.produits`).
5. Comptes internes : `npx tsx --env-file=.env scripts/internal-role.ts <email> supervisor|tech_admin`, puis activez leur double authentification. `ALLOW_NO_MFA_FOR_TESTS` reste vide.

## Ordre d'ouverture
1. GNAKRY ID seul, produits inchangés.
2. GNAKRYSMS (`GNAKRY_ID_ENABLED=1`), puis GnakryPay (`NEXT_PUBLIC_GNAKRY_ID_ENABLED=1`).
3. Vérification en pilote silencieux ; `GNAKRY_KYB_ENFORCE=1` seulement après validation des résultats sur de vrais dossiers (`npm run evaluer`).
4. Page `/fr/compte` (`GNAKRY_ID_PUBLIC=1`).

## Retour arrière
Remettez les variables à `0` : les produits reviennent à leur connexion actuelle. Les colonnes ajoutées peuvent rester. GnakryPay : appliquez `npm run db:migrate` (migrations 0042 à 0044) avant d'activer.

## Sauvegardes
`infra/logto/backup.sh` chaque jour (cron) ; conservez `GNAKRYID_ENCRYPTION_KEY` hors du serveur. Testez la restauration avant l'ouverture, puis chaque mois.

## Brancher les produits (après la mise en ligne de GNAKRY ID)
1. Dans le `.env` du serveur : `GNAKRYSMS_URL`, `GNAKRYPAY_URL`, `GNAKRYCARD_URL`, `WATSHOP_URL`, `WATSHOP_CALLBACK` avec les adresses réelles, puis relancez `scripts/bootstrap.ts`.
2. **Migrations avant tout déploiement**, sinon la connexion existante tombe : GNAKRYSMS `036_gnakry_id.sql`, GnakryPay `0042` à `0044`, GNAKRYCARD `0005_gnakry_id.sql`.
3. Reportez les valeurs de `.env.produits` dans chaque produit, puis passez son drapeau à `1` (`NEXT_PUBLIC_GNAKRY_ID_ENABLED`, et `GNAKRY_ID_ENABLED` côté serveur).
4. WatShop : dans Supabase, Authentication > fournisseurs, ajoutez un fournisseur OIDC `custom:gnakryid` avec l'émetteur, l'identifiant et le secret.
