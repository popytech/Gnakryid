# Premier client OIDC de GNAKRY ID : le site vitrine GNAKRY GROUP.
#
# GNAKRY ID ne porte que l'identité (User, Credential, authentification) —
# volontairement, pas les Organizations Auth0 (plafonnées à 5 sur l'offre
# gratuite, bien trop peu pour représenter chaque organisation cliente de
# l'écosystème). Organization/Membership/Role/Product Access restent 100%
# modélisés dans le Profile Service (services/profile-api/prisma/schema.prisma),
# qui ne dépend donc d'aucune limite de palier Auth0. Chaque futur produit
# (GNAKRYPAY, GNAKRYSMS...) recevra son propre auth0_client dans ce même
# tenant — pas ici, quand son intégration sera à son tour cadrée.

resource "auth0_client" "gnakry_group_web" {
  name        = "GNAKRY GROUP — Site vitrine"
  description = "Client OIDC confidentiel du site institutionnel GNAKRY GROUP."
  app_type    = "regular_web"

  callbacks = concat(
    ["${var.site_base_url}/api/auth/callback"],
    [for url in var.site_extra_base_urls : "${url}/api/auth/callback"],
  )
  allowed_logout_urls = concat([var.site_base_url], var.site_extra_base_urls)

  oidc_conformant = true
  grant_types = [
    "authorization_code",
    "refresh_token",
  ]

  jwt_configuration {
    alg = "RS256"
  }
}

# Authentification confidentielle : le secret est transmis en POST par le
# serveur Next.js du site vitrine, jamais exposé au navigateur.
resource "auth0_client_credentials" "gnakry_group_web" {
  client_id             = auth0_client.gnakry_group_web.id
  authentication_method = "client_secret_post"
}

output "gnakry_group_web_client_id" {
  value = auth0_client.gnakry_group_web.client_id
}

output "gnakry_group_web_client_secret" {
  value     = auth0_client_credentials.gnakry_group_web.client_secret
  sensitive = true
}

output "issuer" {
  description = "À utiliser comme GNAKRY_ID_ISSUER côté site GNAKRY GROUP."
  value       = "https://${var.auth0_domain}/"
}
