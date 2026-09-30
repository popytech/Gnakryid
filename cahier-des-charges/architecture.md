# GNAKRY ID — architecture (validée)

Décidée avec Popy le 2026-09-30, à partir du CDC groupe (§7) et des principes
explicites transmis pour GNAKRY ID. Domaine racine retenu : `gnakry.group`.
Compte Zitadel Cloud (offre gratuite) créé le même jour.

## Contexte

Le CDC (`Cahier_des_charges_GNAKRY_GROUP_v1_1.md`, §7) prévoit déjà un système
d'identité unifié pour tout l'écosystème GNAKRY, et le range explicitement
parmi les priorités des 90 premiers jours (§20.1, ligne 832) — mais en
précisant : « définir l'architecture GNAKRY ID sans nécessairement la
développer intégralement immédiatement ». La livraison complète est
positionnée par le CDC lui-même à l'horizon H2‑2027 (§20) ; le groupe a
choisi d'avancer le cadrage (et un premier squelette de code) avant cette
échéance.

## 1. État du dépôt GNAKRY GROUP au moment du cadrage

- Next.js 16 App Router, TypeScript, Tailwind CSS 4, shadcn/ui, 100 % statique.
- Aucune brique backend n'existait : pas de `app/api/`, pas de
  `middleware.ts`, pas de base de données, pas de package d'authentification.
- `app/account/page.tsx` était une page marketing pure, CTA vers `#inscription`
  (ancre inexistante) — aucun vrai formulaire.
- `lib/site.ts` (`ACCOUNT_LINKS`) pointait « Se connecter »/« S'inscrire »
  vers cette même page, avec un commentaire explicite : placeholder « tant
  que le vrai domaine n'existe pas ».
- Le CDC (§23.1) a une convention de sous-domaines (`console.`, `api.`,
  `docs.`, `status.`, `pay.`…) qui ne prévoyait aucun sous-domaine identité —
  comblé ici par `id.gnakry.group`.

Conclusion : rien à refactoriser, le travail est entièrement additif.

## 2. Architecture retenue

**Zitadel comme moteur OAuth2/OIDC, démarré sur son offre Cloud, avec
auto-hébergement possible plus tard sans réécriture.**

- Zitadel est certifié OIDC, open-source (Apache-2.0), nativement
  multi-organisation — nécessaire puisque GNAKRY ID doit être un fournisseur
  OIDC neutre pour plusieurs produits clients, pas une app qui authentifie
  juste elle-même.
- Ses objets natifs collent presque 1:1 au modèle du CDC §7.3 :
  - `Organization` Zitadel ≈ `Organization` du CDC.
  - `Project` Zitadel (un par produit GNAKRY) + ses `Roles` ≈ `Role` du CDC,
    scopé par produit — GNAKRYPAY définit lui-même
    `merchant/admin/finance/support` dans son propre Project, sans que
    GNAKRY ID n'ait à connaître ces rôles métier.
  - `UserGrant` (User × Org × Project × Roles) ≈ `Membership` + `Product Access`.
  - Credentials, MFA, passkeys, sessions/appareils : gérés nativement.
- Démarrer sur Zitadel Cloud évite une charge d'exploitation immédiate d'un
  serveur d'authentification critique, cohérent avec une équipe sans backend
  en production ailleurs dans l'écosystème. La bascule vers l'auto-hébergement
  se fait plus tard, sans changer de modèle de données ni d'API.

Ce qui reste nécessairement sur-mesure, quel que soit l'outil choisi : les
métadonnées métier d'`Organization`, la sémantique de `Product Access`
(octroi/révocation immédiate), les `Consent`, le `Audit Event` interrogeable,
les invitations d'équipe — porté par le **Profile Service**
(`services/profile-api/`).

## 3. Structure du dépôt

```
04-GNAKRYID/
├─ infra/                Zitadel-as-code (Terraform officiel)
└─ services/profile-api/ Next.js route handlers uniquement
   ├─ prisma/schema.prisma
   ├─ app/api/webhooks/zitadel/
   ├─ app/api/organizations/
   ├─ app/api/product-access/
   └─ app/api/audit/
```

## 4. Schéma de données

| Entité CDC §7.3 | Portée par Zitadel ? | Où elle vit réellement |
| --- | --- | --- |
| User | Oui | Zitadel |
| Credential | Oui | Zitadel — ne transite jamais par un produit |
| Organization | Oui (nom, domaines) | Zitadel, complété par `organization_profile` pour les champs métier |
| Membership + Role + Product Access | Partiellement (`UserGrant`) | `product_access` reste la source de vérité du statut (révocation immédiate) |
| Audit Event | Partiel | `audit_event`, alimenté par les webhooks Zitadel + écritures directes |

Détail des tables : voir `services/profile-api/prisma/schema.prisma`
(commenté).

Décision de modélisation : les rôles métier vivent dans le Project Zitadel de
chaque produit, jamais dans GNAKRY ID lui-même.

## 5. Flux d'authentification (Authorization Code + PKCE)

**(i) Connexion sur le site GNAKRY GROUP**

1. Clic sur « Se connecter » → `app/api/auth/login` (site vitrine) génère
   `state`, `nonce`, `code_verifier`/`code_challenge` (S256), les place dans
   un cookie httpOnly court, redirige vers
   `https://id.gnakry.group/oauth/v2/authorize?...`.
2. L'utilisateur s'authentifie sur le domaine de GNAKRY ID — le mot de passe
   n'est jamais vu par le site vitrine.
3. Zitadel pose son cookie de session SSO (scopé à `id.gnakry.group`) et
   redirige avec un `code`.
4. Le callback (serveur) échange le `code` contre des tokens, vérifie la
   signature du `id_token` via JWKS.
5. Le site vitrine crée sa propre session opaque (cookie httpOnly, Secure,
   SameSite=Lax) — les tokens restent côté serveur.

**(ii) SSO vers un second produit (ex. GNAKRYPAY) sans se reconnecter**

1. GNAKRYPAY (son propre `client_id`, son propre Project Zitadel) fait le
   même aller-retour `/authorize` avec son propre couple PKCE.
2. Le cookie SSO déjà posé sur `id.gnakry.group` évite un nouvel écran de
   connexion (Zitadel peut forcer une ré-authentification MFA via
   `acr_values` pour une action sensible).
3. GNAKRYPAY obtient son propre jeu de tokens et sa propre session — cookies
   par domaine, sessions cloisonnées, seul le `sub` est partagé.
4. Validation : JWT + JWKS par défaut. Pour une révocation immédiate,
   access tokens courts (5–15 min) + refresh tokens rotatifs, et un contrôle
   ciblé de `GET /api/product-access/check` avant une action sensible.

## 6. Migration côté GNAKRY GROUP (aucune rupture du site actuel)

| Étape | Fichier | Changement |
| --- | --- | --- |
| 1 | — | Ce dépôt (`04-GNAKRYID`) créé, zéro changement sur GNAKRY GROUP |
| 2 | `lib/site.ts`, `app/account/page.tsx`, `app/api/auth/{login,callback,logout}/route.ts`, `.env.example` | GNAKRY GROUP devient client OIDC |
| 3 | `middleware.ts`, `components/site-header.tsx`, `app/api/auth/session/route.ts` | Affichage de l'état connecté |

Chaque étape se livre et se retire indépendamment.

## 7. Orthographe « GNAKRY ID »

Le groupe utilise parfois « GNAKRYID » (un mot) à l'oral/à l'écrit rapide,
mais toutes les sources officielles (CDC §7/§9/§21/§23, `lib/vision.ts`,
`docs/*.md` du dépôt GNAKRY GROUP) écrivent « GNAKRY ID » (deux mots) —
cohérent avec la convention du groupe où les produits utilisateurs finaux
sont en un mot (GNAKRYPAY, GNAKRYCARD…) mais les briques d'infrastructure
transverses gardent un espace (GNAKRY ID, GNAKRY Console, GNAKRY API).
Retenu : « GNAKRY ID » dans toute la documentation et les textes visibles ;
identifiants techniques en kebab-case (`gnakry-id`, préfixe d'env
`GNAKRY_ID_*`).
