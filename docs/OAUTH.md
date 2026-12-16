# Configuration OAuth Google

Le bouton « Continuer avec Google » reste désactivé tant que le backend ne déclare pas Google comme configuré. La page de connexion appelle `GET /api/auth/oauth/providers` et désactive le bouton quand `google` est `false`.

Aucun secret ne doit être placé dans le frontend. Les variables ci-dessous vont dans l'environnement du backend (`backend/.env` en local, variables d'environnement Render en production). Le fichier `backend/.env` est ignoré par Git.

## Variables (Render / backend)

```env
CLIENT_URL=https://<domaine-frontend>.vercel.app
PUBLIC_BASE_URL=https://mon-celebra.onrender.com
GOOGLE_CLIENT_ID=<votre-google-client-id>.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=<votre-google-client-secret>
GOOGLE_REDIRECT_URI=https://<domaine-frontend>.vercel.app/api/auth/google/callback
```

`GOOGLE_REDIRECT_URI` peut rester vide : le backend utilisera alors `${CLIENT_URL}/api/auth/google/callback`.

## Google Cloud Console

1. `APIs & Services` > `OAuth consent screen` : type `External`, renseigner le nom, email support, domaine.
2. Scopes : `openid`, `email`, `profile`.
3. Pour que **tous les utilisateurs** puissent se connecter, publier l'application en **Production**. En mode `Testing`, seuls les comptes ajoutés comme `Test users` passent.
4. `Credentials` > `Create credentials` > `OAuth client ID` > `Web application`.
5. Ajouter les Redirect URIs :
   - `https://<domaine-frontend>.vercel.app/api/auth/google/callback`
   - `http://localhost:5173/api/auth/google/callback` (local)
6. Copier le Client ID et générer/régénérer le Client secret, puis le mettre dans Render.

> Si un secret a été partagé hors environnement sécurisé, régénère-le dans Google Cloud Console avant la mise en production.

## Vercel / frontend

Aucune clé OAuth dans Vercel ni dans le code frontend. Le frontend utilise le proxy `/api`.

## Vérification

```bash
curl https://mon-celebra.onrender.com/api/auth/oauth/providers
```

Résultat attendu quand configuré :

```json
{"success":true,"data":{"google":true}}
```

Puis ouvrir `/connexion` : le bouton Google est actif. Après validation Google, le backend crée ou lie le compte utilisateur, pose le cookie de session et redirige vers le tableau de bord.

## Dépannage

| Symptôme | Cause probable | Correction |
| --- | --- | --- |
| Bouton grisé | Variables absentes ou backend non redémarré | Renseigner les variables puis redémarrer Render |
| `redirect_uri_mismatch` | Callback différent de l'URI enregistrée | Corriger l'URI dans Google Console et `GOOGLE_REDIRECT_URI` |
| Compte refusé | App OAuth en mode `Testing` | Publier l'application en Production |
| Session non conservée | `CLIENT_URL` incorrect ou rewrite `/api` absent | Corriger `CLIENT_URL` et la config Vercel |
