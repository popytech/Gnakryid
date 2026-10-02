# Kit d'intégration GNAKRY ID — Next.js App Router

Code exact utilisé par GNAKRY GROUP pour devenir client OIDC de GNAKRY ID,
sans aucune dépendance à GNAKRY GROUP — copier-coller directement dans un
nouveau produit. Voir `../../cahier-des-charges/integrer-un-produit.md` pour
la procédure complète (Terraform compris).

## Installation

1. Copier `lib/auth/` et `app/api/auth/` dans le projet cible (même structure
   App Router : `lib/auth/*.ts`, `app/api/auth/{login,callback,logout,session}/route.ts`).
2. Installer la dépendance : `npm install jose`.
3. Renseigner les 5 variables d'environnement :
   ```
   GNAKRY_ID_ISSUER=
   GNAKRY_ID_CLIENT_ID=
   GNAKRY_ID_CLIENT_SECRET=
   GNAKRY_ID_REDIRECT_URI=
   SESSION_SECRET=
   ```
4. Faire pointer vos boutons « Se connecter » / « S'inscrire » vers
   `/api/auth/login` et `/api/auth/login?screen=signup`.
5. Adapter les constantes `CONFIG_ERROR_REDIRECT` (`login/route.ts`) et
   `REDIRECTS` (`callback/route.ts`) vers les pages réelles de votre produit
   (par défaut : `/`).

## Ce que ce kit fait et ne fait pas

- Fait : Authorization Code + PKCE, vérification JWKS du `id_token`, session
  chiffrée en cookie httpOnly (pas de base de données nécessaire).
- Ne fait pas : gestion des rôles/permissions métier (à votre produit),
  gestion d'organisations multi-membres (voir le Profile Service GNAKRY ID,
  `../../services/profile-api/`), affichage de l'état connecté dans une
  interface (voir la mise en garde dans `lib/auth/current-user.ts` sur le
  rendu statique).

## Vérifier que ça marche

```bash
curl -s -D - -o /dev/null "http://localhost:3000/api/auth/login"
```

Doit répondre `307` avec un `location` vers `<GNAKRY_ID_ISSUER>/authorize` et
un `set-cookie` pour `gnakry_auth_tx`. Ouvrir cette URL `location` dans un
vrai navigateur doit afficher l'écran de connexion GNAKRY ID — c'est la
preuve que `client_id`/`redirect_uri` sont correctement enregistrés côté
GNAKRY ID.
