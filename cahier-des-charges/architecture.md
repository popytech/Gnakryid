# GNAKRY ID — architecture (validée, révisée)

Décidée avec Popy le 2026-09-30, révisée le 2026-10-02 (remplacement de
Zitadel par Auth0). Domaine racine retenu : `gnakry.group`.

## Contexte

Le CDC (`Cahier_des_charges_GNAKRY_GROUP_v1_1.md`, §7) prévoit déjà un système
d'identité unifié pour tout l'écosystème GNAKRY, et le range explicitement
parmi les priorités des 90 premiers jours (§20.1, ligne 832) — en précisant :
« définir l'architecture GNAKRY ID sans nécessairement la développer
intégralement immédiatement ». La livraison complète est positionnée par le
CDC à l'horizon H2‑2027 (§20) ; le groupe a choisi d'avancer le cadrage et un
premier squelette de code avant cette échéance.

## 1. État du dépôt GNAKRY GROUP au moment du cadrage

- Next.js 16 App Router, TypeScript, Tailwind CSS 4, shadcn/ui, 100 % statique.
- Aucune brique backend n'existait : pas de `app/api/`, pas de
  `middleware.ts`, pas de base de données, pas de package d'authentification.
- `app/account/page.tsx` était une page marketing pure, CTA vers `#inscription`
  (ancre inexistante) — aucun vrai formulaire.
- Le CDC (§23.1) a une convention de sous-domaines qui ne prévoyait aucun
  sous-domaine identité — comblé par `id.gnakry.group`.

Conclusion : rien à refactoriser, le travail est entièrement additif.

## 2. Architecture retenue

**Auth0 comme fournisseur OAuth2/OIDC géré (offre gratuite, 25 000
utilisateurs actifs/mois), complété par un Profile Service propre qui porte
l'intégralité du modèle métier GNAKRY.**

### Pourquoi Auth0 (remplace Zitadel)

Zitadel a été écarté à la demande du groupe. Auth0 reste un choix cohérent
avec les principes transmis pour GNAKRY ID :

- Fournisseur OIDC à part entière : plusieurs « Applications » (une par
  produit GNAKRY) s'enregistrent dans le même tenant, chacune avec son propre
  `client_id`/`client_secret`, toutes authentifiant les mêmes utilisateurs —
  exactement le modèle « un fournisseur neutre, plusieurs clients ».
- Offre gratuite généreuse (25 000 MAU, sans carte bancaire), pas
  d'exploitation d'un serveur d'authentification à gérer soi-même.
- Univers très documenté, Terraform officiel maintenu par Auth0 lui-même.

**Changement de modélisation important par rapport à la version Zitadel du
plan** : les Organizations Auth0 sont plafonnées à **5** sur l'offre
gratuite — beaucoup trop peu pour représenter chaque organisation cliente de
l'écosystème (un marchand GNAKRYPAY, un client WatsShop...). Décision : GNAKRY
ID / Auth0 ne porte donc QUE l'identité et l'authentification (User,
Credential, MFA, Session) ; Organization, Membership, Role et Product Access
sont modélisés à 100 % dans le Profile Service, sans dépendre d'aucun palier
Auth0. Ce découpage est en réalité plus robuste que la version Zitadel
initiale : un changement de fournisseur d'identité futur n'affecterait plus
que la couche d'authentification, jamais le modèle métier.

## 3. Structure du dépôt

```
04-GNAKRYID/
├─ infra/                Auth0-as-code (Terraform officiel, provider auth0/auth0)
└─ services/profile-api/ Next.js route handlers uniquement
   ├─ prisma/schema.prisma   Organization/Membership/ProductAccess/Consent/Audit
   ├─ app/api/webhooks/auth0/   réception d'un Custom Log Stream Auth0
   ├─ app/api/organizations/
   ├─ app/api/product-access/
   └─ app/api/audit/
```

## 4. Schéma de données

| Entité CDC §7.3 | Portée par Auth0 ? | Où elle vit réellement |
| --- | --- | --- |
| User | Oui | Auth0 |
| Credential | Oui (mot de passe, MFA) | Auth0 — ne transite jamais par un produit |
| Organization | **Non** (plafond de 5 sur l'offre gratuite) | `organization_profile`, id généré par le Profile Service |
| Membership | Non | `membership` (User × Organization, rôle au niveau organisation) |
| Role / Product Access | Non | `product_access` — source de vérité du statut, révocation immédiate |
| Audit Event | Partiel (Log Stream Auth0) | `audit_event`, alimenté par le Log Stream + écritures directes |

Détail des tables : voir `services/profile-api/prisma/schema.prisma`
(commenté).

Décision de modélisation inchangée : les rôles métier précis
(merchant/admin/finance...) restent de la responsabilité de chaque produit,
jamais de GNAKRY ID.

## 5. Flux d'authentification (Authorization Code + PKCE)

Identique dans ses grandes lignes à la version Zitadel — Auth0 est un
fournisseur OIDC standard, le flux ne change pas de nature.

**(i) Connexion sur le site GNAKRY GROUP**

1. Clic sur « Se connecter » → `app/api/auth/login` (site vitrine) génère
   `state`, `nonce`, `code_verifier`/`code_challenge` (S256), redirige vers
   `https://<tenant>.auth0.com/authorize?...`.
2. L'utilisateur s'authentifie sur le domaine Auth0 (Universal Login,
   personnalisable à la marque GNAKRY) — le mot de passe n'est jamais vu par
   le site vitrine.
3. Auth0 pose son propre cookie de session SSO et redirige avec un `code`.
4. Le callback (serveur) échange le `code` contre des tokens, vérifie la
   signature du `id_token` via JWKS.
5. Le site vitrine crée sa propre session opaque (cookie httpOnly, Secure,
   SameSite=Lax) — les tokens restent côté serveur.

**(ii) SSO vers un second produit (ex. GNAKRYPAY) sans se reconnecter**

1. GNAKRYPAY (sa propre Application Auth0 dans le même tenant) fait le même
   aller-retour `/authorize` avec son propre couple PKCE.
2. Le cookie SSO Auth0 déjà posé évite un nouvel écran de connexion.
3. GNAKRYPAY obtient son propre jeu de tokens et sa propre session — seul le
   `sub` (identifiant utilisateur) est partagé.
4. Validation : JWT + JWKS par défaut. Pour une révocation immédiate, un
   contrôle ciblé de `GET /api/product-access/check` avant une action
   sensible (paiement, action admin).

## 6. Migration côté GNAKRY GROUP (aucune rupture du site actuel)

| Étape | Fichier | Changement |
| --- | --- | --- |
| 1 | — | Ce dépôt (`04-GNAKRYID`) créé, zéro changement sur GNAKRY GROUP |
| 2 | `lib/site.ts`, `app/account/page.tsx`, `app/api/auth/{login,callback,logout}/route.ts`, `.env.example` | GNAKRY GROUP devient client OIDC d'Auth0 |
| 3 | `middleware.ts`, `components/site-header.tsx`, `app/api/auth/session/route.ts` | Affichage de l'état connecté |

Chaque étape se livre et se retire indépendamment.

## 7. Orthographe « GNAKRY ID »

Retenu : « GNAKRY ID » (deux mots) dans toute la documentation et les textes
visibles — cohérent avec CDC §7/§9/§21/§23 et `lib/vision.ts`. Identifiants
techniques en kebab-case (`gnakry-id`, préfixe d'env `GNAKRY_ID_*` côté
GNAKRY GROUP).
