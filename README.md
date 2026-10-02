# GNAKRYID
**Phase : P2 — Infrastructure**
**Rôle : Identité numérique**

## Description
Système d'identification et d'authentification unifié (single sign-on) pour les utilisateurs et entreprises de l'écosystème GNAKRY.

## Pourquoi cette marque rejoint GNAKRY
Répond au besoin **« s'identifier »** de la règle d'or GNAKRY : une seule identité pour accéder à GNAKRYSMS, GNAKRYPAY, GNAKRYAI, GNAKRYSHOP, etc.

## Rôle dans l'écosystème
- Authentification centralisée pour toutes les marques GNAKRY
- Profil entreprise unique (informations partagées entre GNAKRYSMS, GNAKRYPAY, GNAKRYSHOP...)
- Base du futur GNAKRYDEV (SSO réutilisable par tous les développements internes)

## Architecture retenue (cadrée, voir cahier-des-charges/architecture.md)

- **Auth0** comme fournisseur OAuth2/OpenID Connect géré, offre gratuite
  (25 000 utilisateurs actifs/mois, sans carte bancaire). Porte uniquement
  l'identité et l'authentification (utilisateur, mot de passe, MFA).
- Un **Profile Service** dédié (`services/profile-api/`) porte tout le reste
  du modèle métier GNAKRY : organisations, appartenance (Membership), statut
  d'accès produit, consentements, invitations, journal d'audit — délibérément
  pas via les Organizations Auth0, plafonnées à 5 sur l'offre gratuite.
- Domaine : `id.gnakry.group` (le groupe a retenu `gnakry.group` comme nom de
  domaine racine).
- Chaque produit (GNAKRYPAY, GNAKRYSMS...) devient une Application OIDC
  indépendante dans le même tenant Auth0 — GNAKRY ID ne connaît jamais les
  permissions internes d'un produit.

## Statut actuel

🟡 En cours — architecture actée (révisée le 2026-10-02 : Zitadel remplacé
par Auth0 à la demande du groupe) et premier squelette de code posé
(`infra/`, `services/profile-api/`), avant même la Phase 2 initialement
prévue. Rien n'est encore déployé en production.

## Prochaines étapes
- [x] Choisir l'architecture d'authentification partagée → Auth0 + Profile Service dédié
- [x] Nom de domaine racine du groupe → gnakry.group
- [x] Créer un tenant Auth0 et une application Machine to Machine, lancer `terraform apply` dans `infra/`
- [x] Brancher les boutons « Se connecter »/« S'inscrire » du site GNAKRY GROUP — testé de bout en bout contre le vrai tenant
- [ ] Provisionner une base Postgres pour `services/profile-api/` et lancer les migrations
- [ ] Connecter un deuxième produit (voir `cahier-des-charges/integrer-un-produit.md`)

## Contenu de ce dossier
- `README.md` — cette fiche
- `cahier-des-charges/` — spécification fonctionnelle (CDC groupe §7), document d'architecture détaillé, et guide pour connecter un nouveau produit
- `infra/` — configuration Terraform des applications OIDC (GNAKRY GROUP, et chaque futur produit) dans Auth0
- `services/profile-api/` — API Next.js portant les objets métier GNAKRY (organisations, membres, accès produit, audit)
- `integrations/nextjs-client-kit/` — code de connexion (login/callback/logout) prêt à copier dans un nouveau produit Next.js
