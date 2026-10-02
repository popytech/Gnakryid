# Infrastructure GNAKRY ID (Terraform / Auth0)

Déclare le premier client OIDC de GNAKRY ID : le site vitrine GNAKRY GROUP.

## Prérequis

1. Un tenant Auth0 (offre gratuite, créé sur auth0.com — jusqu'à 25 000
   utilisateurs actifs/mois, sans carte bancaire).
2. Une application **Machine to Machine** dans ce tenant, autorisée sur
   l'**Auth0 Management API** avec au minimum les scopes `create:clients`,
   `read:clients`, `update:clients` (Dashboard → Applications → Create
   Application → Machine to Machine Applications → sélectionner "Auth0
   Management API" → cocher ces scopes). Son Client ID / Client Secret
   servent à authentifier Terraform — ils ne sont PAS ceux du site vitrine.

## Utilisation

```bash
cp terraform.tfvars.example terraform.tfvars   # puis remplir les vraies valeurs
terraform init
terraform plan
terraform apply
```

En sortie : `gnakry_group_web_client_id` et `gnakry_group_web_client_secret`
(sensible — `terraform output -raw gnakry_group_web_client_secret` pour
l'afficher) à reporter dans le `.env.local` du dépôt `GNAKRY GROUP`
(`GNAKRY_ID_CLIENT_ID`, `GNAKRY_ID_CLIENT_SECRET`), et `issuer` pour
`GNAKRY_ID_ISSUER`.

## Pourquoi pas les Organizations Auth0

L'offre gratuite plafonne les Organizations à 5 — bien trop peu pour
représenter chaque organisation cliente de l'écosystème GNAKRY (un
GNAKRYPAY marchand, un client WatsShop...). GNAKRY ID / Auth0 ne porte donc
que l'identité (utilisateur, mot de passe, MFA) ; Organization, Membership,
Role et Product Access sont modélisés entièrement dans
`services/profile-api/` — voir son `prisma/schema.prisma`. Ce choix évite
toute dépendance à un plafond de palier Auth0.

## À vérifier avant le premier `terraform apply`

Les noms d'arguments des ressources `auth0_client` et
`auth0_client_credentials` ci-dessous ont été vérifiés contre la
documentation et les exemples publics du provider `auth0/auth0` au moment
de l'écriture (2026-10), mais un schéma de provider peut changer d'une
version à l'autre. `terraform plan` échouera clairement si un champ a
changé de nom.

## Ce que ce dossier ne fait pas (encore)

Chaque futur produit GNAKRY (GNAKRYPAY, GNAKRYSMS...) aura besoin de son
propre `auth0_client` dans ce même tenant — à ajouter ici quand
l'intégration de ce produit sera à son tour cadrée, pas de manière
anticipée.
