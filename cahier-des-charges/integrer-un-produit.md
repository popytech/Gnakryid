# Connecter un produit GNAKRY à GNAKRY ID

Guide reproductible, écrit après l'intégration réelle de GNAKRY GROUP
(premier client OIDC, voir `architecture.md`). À suivre telle quelle pour
GNAKRYPAY, GNAKRYSMS, WatsShop, ou tout futur produit.

## Ce qui ne change jamais

- **Un seul tenant Auth0** pour tout l'écosystème : chaque produit est une
  **Application** distincte dans ce même tenant, jamais un tenant séparé —
  c'est ce qui permet la connexion unique (SSO) entre produits.
- **Les rôles métier précis** (merchant/admin/finance...) restent de la
  responsabilité du produit, jamais de GNAKRY ID.
- **Aucun produit ne stocke de mot de passe.**

## Étape 1 — Déclarer le produit dans Auth0 (Terraform)

Dans `04-GNAKRYID/infra/main.tf`, ajouter un bloc par produit, sur le modèle
de celui de GNAKRY GROUP :

```hcl
resource "auth0_client" "nom_du_produit_web" {
  name        = "NOM DU PRODUIT — description courte"
  description = "Client OIDC confidentiel de <produit>."
  app_type    = "regular_web"

  callbacks           = ["https://vrai-domaine-du-produit/api/auth/callback"]
  allowed_logout_urls = ["https://vrai-domaine-du-produit"]

  oidc_conformant = true
  grant_types = [
    "authorization_code",
    "refresh_token",
  ]

  jwt_configuration {
    alg = "RS256"
  }
}

resource "auth0_client_credentials" "nom_du_produit_web" {
  client_id             = auth0_client.nom_du_produit_web.id
  authentication_method = "client_secret_post"
}

output "nom_du_produit_web_client_id" {
  value = auth0_client.nom_du_produit_web.client_id
}
```

Puis `terraform plan` / `terraform apply` depuis `04-GNAKRYID/infra/`.

**Important (déjà rencontré avec GNAKRY GROUP)** : le provider Auth0 ne
stocke plus le `client_secret` dans son état (`client_secret_wo`, attribut
write-only). `terraform output` ne pourra pas le relire après coup. Récupérer
le secret une fois depuis **Dashboard Auth0 → Applications → [votre
application] → Settings → Client Secret**.

## Étape 2 — Copier le kit d'intégration

Le dossier `04-GNAKRYID/integrations/nextjs-client-kit/` contient le code
exact utilisé par GNAKRY GROUP, **sans aucune dépendance à GNAKRY GROUP** —
copier-coller tel quel dans un projet Next.js App Router (`lib/auth/` et
`app/api/auth/`). Voir son `README.md` pour le détail et les ajustements
possibles (page de redirection en cas d'erreur, notamment).

Si le produit n'est pas en Next.js, le protocole reste le même
(Authorization Code + PKCE, OIDC standard) — à réimplémenter avec la
librairie OIDC de la stack du produit, en suivant le flux décrit dans
`architecture.md` (§5).

## Étape 3 — Variables d'environnement du produit

```
GNAKRY_ID_ISSUER=https://gnakry.us.auth0.com/
GNAKRY_ID_CLIENT_ID=<client_id de l'étape 1>
GNAKRY_ID_CLIENT_SECRET=<client_secret récupéré dans le Dashboard>
GNAKRY_ID_REDIRECT_URI=https://vrai-domaine-du-produit/api/auth/callback
SESSION_SECRET=<valeur aléatoire propre à CE produit — jamais réutilisée>
```

`SESSION_SECRET` doit être **différent pour chaque produit** : il chiffre la
session de CE produit ; partager la même valeur entre deux produits romprait
le cloisonnement de leurs sessions respectives.

## Étape 4 — Accès produit et rôles (si nécessaire)

Si le produit a besoin de savoir à quelle organisation l'utilisateur
appartient, ou si son accès est actif :

```
GET https://<profile-service>/api/product-access/check?organizationId=...&productId=...
Authorization: Bearer <access_token de l'utilisateur>
```

Voir `04-GNAKRYID/services/profile-api/README.md` pour tous les endpoints.
Le produit doit d'abord exister comme ligne dans la table `product` du
Profile Service (`auth0ClientId` = le `client_id` de l'étape 1).

## Checklist

- [ ] Application créée dans Auth0 (Terraform, Étape 1)
- [ ] `client_secret` récupéré depuis le Dashboard
- [ ] Kit copié dans le produit (Étape 2)
- [ ] Variables d'environnement renseignées (Étape 3), `SESSION_SECRET` propre au produit
- [ ] Callback et logout testés contre le vrai tenant (comme fait pour GNAKRY GROUP : `curl` sur `/api/auth/login`, vérifier qu'Auth0 répond par une redirection vers `/u/login`)
- [ ] Si besoin : produit enregistré dans le Profile Service (`product`), logique d'octroi/révocation d'accès branchée
