provider "zitadel" {
  domain           = var.zitadel_domain
  port             = "443"
  insecure         = false
  jwt_profile_file = var.zitadel_jwt_profile_file
}
