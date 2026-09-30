# GNAKRY ID — Profile Service

API (Next.js route handlers, aucune page) portant les objets métier que
Zitadel ne modélise pas nativement : profils d'organisation, statut d'accès
produit, consentements, préférences, invitations d'équipe et journal
d'audit. Voir le schéma commenté dans `prisma/schema.prisma` pour le détail
de la répartition Zitadel / Profile Service.

## Démarrage

```bash
npm install
cp .env.example .env.local   # remplir DATABASE_URL, ZITADEL_ISSUER, ZITADEL_WEBHOOK_SECRET
npm run prisma:migrate       # crée les tables
npm run dev                  # http://localhost:3000
```

## Authentification des routes

Chaque route (sauf le webhook) attend un en-tête
`Authorization: Bearer <access_token>` — un access token émis par GNAKRY ID
(Zitadel) pour l'utilisateur courant. La signature est vérifiée via le JWKS
de l'instance, résolu depuis `ZITADEL_ISSUER/.well-known/openid-configuration`.

## Endpoints

| Méthode | Route | Rôle |
| --- | --- | --- |
| POST | `/api/organizations` | Crée le profil GNAKRY d'une organisation déjà existante côté Zitadel |
| GET | `/api/organizations/:id` | Lit un profil d'organisation (owner uniquement pour l'instant) |
| POST | `/api/product-access` | Octroie l'accès d'une organisation à un produit |
| DELETE | `/api/product-access/:id` | Révoque un accès produit — immédiat, avant même la propagation côté Zitadel |
| GET | `/api/product-access/check?organizationId=&productId=` | Contrôle rapide de statut, à appeler avant une action sensible |
| GET | `/api/audit?organizationId=` | Journal d'audit d'une organisation |
| POST | `/api/webhooks/zitadel` | Réception des événements Zitadel — **payload à finaliser**, voir le commentaire dans le fichier |

## Limites connues de ce premier jet

- Autorisation simplifiée à « seul l'owner peut agir » : un vrai modèle
  multi-membres (un admin non-owner qui gère les accès produit) demande
  d'interroger l'API Management de Zitadel pour vérifier l'appartenance —
  pas encore fait ici.
- Le format exact du payload webhook Zitadel n'a pas pu être vérifié en
  conditions réelles pendant le cadrage : à ajuster à la première Action
  configurée en conditions réelles.
- Pas encore de rate limiting ni de tests automatisés.
