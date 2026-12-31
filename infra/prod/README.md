# Mise en ligne (serveur Ubuntu avec Docker, 8 Go de RAM conseillés)
1. DNS : enregistrement A `id.gnakry.africa` vers l'adresse du serveur.
2. `cp .env.example .env`, ajoutez les variables de `services/gnakryid/.env.example` (sans `AI_PROVIDER` ni `ALLOW_NO_MFA_FOR_TESTS`).
3. `docker compose up -d --build`
4. Première fois :
   - `docker compose exec logto npm run cli db config rotate oidc.privateKeys -- --type rsa && docker compose restart logto`
   - accès de gestion : `docker compose exec -T logto-db psql -U logto -d logto -v id=<LOGTO_M2M_ID> -v secret=<LOGTO_M2M_SECRET> < ../logto/init.sql`
   - `docker compose exec app npx tsx scripts/migrate.ts`
   - `touch produits.env && docker compose run --rm -v ./.env:/app/.env -v ./produits.env:/app/.env.produits app npx tsx scripts/bootstrap.ts && docker compose up -d`
5. `docker compose exec app npx tsx scripts/verifier-cles.ts`

Sauvegardes, comptes superviseurs et ordre d'ouverture : `services/gnakryid/DEPLOIEMENT.md`.
