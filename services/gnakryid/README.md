# GNAKRY ID — service (compte, vérification, supervision)

## Test en local
```sh
cd infra/logto && cp .env.example .env          # renseignez les mots de passe
docker compose up -d
docker compose exec logto npm run cli db config rotate oidc.privateKeys -- --type rsa && docker compose restart logto   # GnakryPay exige RS256
cd ../../services/gnakryid && cp .env.example .env
npm ci && npm run migrate
# Première fois : créer l'accès de gestion (LOGTO_M2M_ID / LOGTO_M2M_SECRET de .env), depuis infra/logto :
#   docker compose exec -T logto-db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v id="$0" -v secret="$1"' <id> <secret> < init.sql
npx tsx --env-file=.env scripts/bootstrap.ts    # applications, connecteurs, connexion par code
npm run build && npm start                      # et, à côté : npm run worker
```
Codes e-mail reçus en test : http://localhost:8025.

## Poser les clés (`.env`)
| Variable | Valeur |
|---|---|
| `AI_PROVIDER` | **vide** (la valeur `fake` simule la lecture) |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | seule la clé Anthropic est obligatoire : chaque pièce est lue deux fois (par deux modèles Claude sans clé OpenAI) |
| `GNAKRYSMS_API_KEY`, `GNAKRYSMS_SENDER` | clé API GNAKRYSMS et nom d'expéditeur **validé** (numéros guinéens seulement) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | obligatoires pour les codes e-mail (l'API GNAKRYSMS n'envoie pas d'e-mail) |

Puis `npm run cles` (ou `npm run cles +224XXXXXXXXX`) vérifie chaque accès sans envoyer de SMS, et vous relancez l'application et le worker.

## Mesurer la fiabilité
`npm run evaluer -- <dossiers>` : décisions justes, acceptés et refusés à tort, désaccords des deux IA. Format des dossiers en tête de `scripts/evaluer.ts`. Lecture facturée par les deux IA ; gardez ces dossiers réels hors du dépôt.

## Vérifications
- `npm test` : règles, chiffrement, signatures.
- `npx tsx --env-file=.env scripts/e2e.ts` : dossier complet (lecteur factice, antivirus, webhooks).
- `npx tsx --env-file=.env scripts/e2e-login.ts` : inscription, connexion partagée, Mon compte (serveur lancé avec `ALLOW_NO_MFA_FOR_TESTS=1`).

Voir aussi `DEPLOIEMENT.md` et `AJOUTER-UN-PRODUIT.md`.
