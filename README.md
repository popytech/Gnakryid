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

- **Zitadel** (open-source, certifié OIDC) comme fournisseur OAuth2/OpenID
  Connect, démarré sur l'offre Cloud gratuite, avec auto-hébergement possible
  plus tard sans réécriture.
- Un **Profile Service** dédié (`services/profile-api/`) pour ce que Zitadel
  ne modélise pas : profils d'organisation, statut d'accès produit,
  consentements, invitations, journal d'audit.
- Domaine : `id.gnakry.group` (le groupe a retenu `gnakry.group` comme nom de
  domaine racine — pas `gnakryid.com`, qui n'est plus d'actualité).
- Chaque produit (GNAKRYPAY, GNAKRYSMS...) devient un client OIDC indépendant
  de GNAKRY ID, avec son propre Project Zitadel et ses propres rôles métier —
  GNAKRY ID ne connaît jamais les permissions internes d'un produit.

## Statut actuel

🟡 En cours — architecture actée et premier squelette de code posé
(`infra/`, `services/profile-api/`), avant même la Phase 2 initialement
prévue : le groupe a choisi d'avancer le cadrage. Rien n'est encore déployé
en production.

## Prochaines étapes
- [x] Choisir l'architecture d'authentification partagée → Zitadel + Profile Service dédié
- [x] Nom de domaine racine du groupe → gnakry.group
- [ ] Créer le compte de service Zitadel (clé JSON) et lancer `terraform apply` dans `infra/`
- [ ] Provisionner une base Postgres pour `services/profile-api/` et lancer les migrations
- [ ] Brancher les boutons « Se connecter »/« S'inscrire » du site GNAKRY GROUP sur ce client OIDC

## Contenu de ce dossier
- `README.md` — cette fiche
- `cahier-des-charges/` — spécification fonctionnelle (CDC groupe §7) et le document d'architecture détaillé
- `infra/` — configuration Terraform du client OIDC GNAKRY GROUP dans Zitadel
- `services/profile-api/` — API Next.js portant les objets métier GNAKRY (organisations, accès produit, audit)
