terraform {
  required_version = ">= 1.7.0"

  required_providers {
    auth0 = {
      source  = "auth0/auth0"
      # Champs vérifiés contre les exemples officiels du provider au
      # 2026-10 ; reconfirmer la dernière version sur le Registry avant le
      # premier `terraform init`.
      version = "~> 1.0"
    }
  }
}
