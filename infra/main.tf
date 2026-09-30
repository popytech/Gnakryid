# Premier client OIDC de GNAKRY ID : le site vitrine GNAKRY GROUP.
#
# GNAKRY GROUP n'a pas de rôles métier propres (ce n'est pas un "produit" au
# sens du CDC §7.3) : ce Project ne sert qu'à isoler son Application OIDC.
# Chaque futur produit (GNAKRYPAY, GNAKRYSMS...) recevra son propre
# zitadel_project, avec ses propres zitadel_project_role — pas ici, quand
# son intégration sera à son tour cadrée.

resource "zitadel_project" "gnakry_group" {
  org_id                 = var.org_id
  name                   = "GNAKRY GROUP"
  project_role_assertion = false
  project_role_check     = false
  has_project_check      = false
}

# Application confidentielle (le code d'échange tourne côté serveur Next.js,
# jamais dans le navigateur) : Authorization Code + PKCE, secret transmis en
# Basic Auth. Voir docs/ARCHITECTURE.md du dépôt GNAKRY GROUP (§6 du plan)
# pour le déroulé complet du flux.
resource "zitadel_application_oidc" "gnakry_group_web" {
  org_id     = var.org_id
  project_id = zitadel_project.gnakry_group.id
  name       = "gnakry-group-web"

  redirect_uris = [
    "${var.site_base_url}/api/auth/callback",
  ]
  post_logout_redirect_uris = [
    var.site_base_url,
  ]

  response_types = ["OIDC_RESPONSE_TYPE_CODE"]
  grant_types = [
    "OIDC_GRANT_TYPE_AUTHORIZATION_CODE",
    "OIDC_GRANT_TYPE_REFRESH_TOKEN",
  ]

  app_type          = "OIDC_APP_TYPE_WEB"
  auth_method_type  = "OIDC_AUTH_METHOD_TYPE_BASIC"
  version           = "OIDC_VERSION_1_0"
  access_token_type = "OIDC_TOKEN_TYPE_BEARER"

  dev_mode                    = false
  access_token_role_assertion = false
  id_token_role_assertion     = false
  id_token_userinfo_assertion = true
}

output "gnakry_group_web_client_id" {
  value = zitadel_application_oidc.gnakry_group_web.client_id
}

output "gnakry_group_web_client_secret" {
  value     = zitadel_application_oidc.gnakry_group_web.client_secret
  sensitive = true
}

output "issuer" {
  description = "À utiliser comme GNAKRY_ID_ISSUER côté site GNAKRY GROUP."
  value       = "https://${var.zitadel_domain}"
}
