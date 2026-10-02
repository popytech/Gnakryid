variable "auth0_domain" {
  description = <<-EOT
    Domaine du tenant Auth0, ex. "gnakry.eu.auth0.com" — visible dans
    Dashboard Auth0 > Applications > [n'importe quelle app] > Domain.
  EOT
  type = string
}

variable "auth0_client_id" {
  description = <<-EOT
    Client ID de l'application Machine-to-Machine Auth0 autorisée sur
    l'API Management (Dashboard > Applications > créer une app "Machine to
    Machine", l'autoriser sur "Auth0 Management API" avec les scopes
    create:clients, read:clients, update:clients).
  EOT
  type = string
}

variable "auth0_client_secret" {
  description = "Client Secret de cette même application Machine-to-Machine."
  type        = string
  sensitive   = true
}

variable "site_base_url" {
  description = "URL publique définitive du site GNAKRY GROUP, sans slash final."
  type        = string
  default     = "https://www.gnakry.group"
}

variable "site_extra_base_urls" {
  description = <<-EOT
    URLs supplémentaires autorisées pour callbacks/allowed_logout_urls — le
    domaine Vercel de test tant que site_base_url n'est pas acheté/déployé,
    par exemple. À vider une fois gnakry.group en production.
  EOT
  type    = list(string)
  default = []
}
