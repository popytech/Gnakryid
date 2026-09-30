# Infrastructure GNAKRY ID (Terraform / Zitadel)

Déclare le premier client OIDC de GNAKRY ID : le site vitrine GNAKRY GROUP.
Ne crée ni organisation ni compte de service — ceux-ci existent déjà (compte
Zitadel Cloud gratuit) et sont fournis en variables.

## Prérequis

1. Un compte de service Zitadel avec une clé JSON téléchargée
   (Console Zitadel → Service Users → New → clé au format JSON).
2. L'id de votre organisation Zitadel (Console → Organization → Details).
3. Le domaine de votre instance (visible dans l'URL de la console,
   `https://<ceci>.zitadel.cloud`).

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
(`GNAKRY_ID_CLIENT_ID`, `GNAKRY_ID_CLIENT_SECRET`).

## À vérifier avant le premier `terraform apply`

Les noms d'arguments des ressources `zitadel_project` et
`zitadel_application_oidc` ci-dessous ont été vérifiés contre la
documentation et les exemples publics du provider `zitadel/zitadel` au
moment de l'écriture (2026-09), mais un schéma de provider peut changer
d'une version à l'autre. `terraform plan` échouera clairement si un champ a
changé de nom — ce n'est pas un risque de sécurité, juste une friction à
corriger avant le premier `apply`.

## Ce que ce dossier ne fait pas (encore)

Chaque futur produit GNAKRY (GNAKRYPAY, GNAKRYSMS...) aura besoin de son
propre `zitadel_project` + ses `zitadel_project_role` + sa propre
`zitadel_application_oidc` — à ajouter ici quand l'intégration de ce produit
sera à son tour cadrée, pas de manière anticipée.
