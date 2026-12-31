# Brancher un produit à GNAKRY ID

1. **Connexion** : créez dans la console Logto une application web (OpenID Connect, code + PKCE). Identifiant stable de la personne : `sub` (`gnakry_id`). Ne rattachez un compte existant que sur un e-mail ou un téléphone vérifié, jamais sur un nom.
2. **Clé API** : `npx tsx --env-file=.env scripts/client.ts <produit> <url-webhook>`. La clé et le secret ne s'affichent qu'une fois.
3. **Rattachement** : à chaque connexion, `PUT /api/v1/product-links` avec `{"gnakry_id","local_id","open_balance"}`.
4. **Vérification d'entreprise** : `POST /api/v1/verifications` avec l'en-tête `Idempotency-Key` et `{"external_id","gnakry_id","return_url"}`. Redirigez la personne vers `url`. Suivi : `GET /api/v1/verifications/{id}`.
5. **Webhooks** : en-tête `x-gnakryid-signature: t=<secondes>,v1=<hmac-sha256("t.corps")>`. Refusez au-delà de 5 minutes, ignorez un `id` déjà traité, répondez 2xx.
   - `verification.submitted|needs_correction|verified|rejected|expired|revoked`
   - `account.updated`
   - `account.deletion_requested` : répondez **409** si un solde ou un reversement reste ouvert, 2xx sinon.

Le produit doit continuer de fonctionner si GNAKRY ID ne répond pas : paiements, envois, soldes et clés API n'en dépendent jamais.
