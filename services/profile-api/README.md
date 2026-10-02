# GNAKRY ID — Profile Service

API (Next.js route handlers, aucune page) portant tout ce qu'Auth0 ne
modélise pas : organisations, appartenance (Membership), statut d'accès
produit, consentements, préférences, invitations d'équipe et journal
d'audit. Auth0 ne porte que l'identité et l'authentification (User,
Credential, Session) — voir le schéma commenté dans `prisma/schema.prisma`
pour le détail et la raison de ce découpage (les Organizations Auth0 sont
plafonnées à 5 sur l'offre gratuite, inutilisables pour modéliser chaque
organisation cliente de l'écosystème).

## Démarrage

```bash
npm install
cp .env.example .env.local   # remplir DATABASE_URL, AUTH0_ISSUER, AUTH0_LOG_STREAM_TOKEN
npm run prisma:migrate       # crée les tables
npm run dev                  # http://localhost:3000
```

## Authentification des routes

Chaque route (sauf le webhook) attend un en-tête
`Authorization: Bearer <access_token>` — un access token émis par GNAKRY ID
(Auth0) pour l'utilisateur courant. La signature est vérifiée via le JWKS du
tenant, résolu depuis `AUTH0_ISSUER/.well-known/openid-configuration`.

## Endpoints

| Méthode | Route | Rôle |
| --- | --- | --- |
| POST | `/api/organizations` | Crée une organisation (id généré ici, Auth0 n'en porte pas la notion) ; l'appelant en devient owner + premier membre |
| GET | `/api/organizations/:id` | Lit un profil d'organisation (owner uniquement pour l'instant) |
| POST | `/api/product-access` | Octroie l'accès d'une organisation à un produit |
| DELETE | `/api/product-access/:id` | Révoque un accès produit — immédiat, seule source de vérité |
| GET | `/api/product-access/check?organizationId=&productId=` | Contrôle rapide de statut, à appeler avant une action sensible |
| GET | `/api/audit?organizationId=` | Journal d'audit d'une organisation |
| POST | `/api/webhooks/auth0` | Réception d'un lot d'événements via un Custom Log Stream Auth0 |

## Limites connues de ce premier jet

- Autorisation simplifiée à « seul l'owner peut agir » : la table
  `Membership` existe (plusieurs utilisateurs par organisation), mais
  l'autorisation multi-membres (un admin non-owner qui gère les accès
  produit) n'est pas encore branchée.
- Pas encore de rate limiting ni de tests automatisés.
