variable "zitadel_domain" {
  description = <<-EOT
    Domaine de l'instance Zitadel Cloud (sans schéma), ex.
    "gnakry-abc123.zitadel.cloud" — visible dans la console Zitadel après
    création du compte gratuit.
  EOT
  type = string
}

variable "zitadel_jwt_profile_file" {
  description = <<-EOT
    Chemin vers le fichier de clé JSON d'un compte de service Zitadel
    (rôle IAM_OWNER ou ORG_OWNER selon la portée souhaitée), généré depuis
    Console Zitadel > Service Users > Keys. Ne JAMAIS committer ce fichier
    (voir .gitignore) ni le coller dans une conversation ou un ticket.
  EOT
  type      = string
  sensitive = true
}

variable "org_id" {
  description = <<-EOT
    Id de l'organisation Zitadel existante (créée automatiquement à
    l'inscription sur l'offre gratuite). Visible dans Console Zitadel >
    Organization > Details.
  EOT
  type = string
}

variable "site_base_url" {
  description = "URL publique du site GNAKRY GROUP, sans slash final."
  type        = string
  default     = "https://www.gnakry.group"
}
