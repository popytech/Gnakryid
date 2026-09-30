terraform {
  required_version = ">= 1.7.0"

  required_providers {
    zitadel = {
      source  = "zitadel/zitadel"
      # Champs vérifiés contre les exemples officiels du provider au
      # 2026-09 ; reconfirmer la dernière version sur le Registry avant le
      # premier `terraform init` (le schéma d'un provider peut évoluer).
      version = "~> 1.2"
    }
  }
}
