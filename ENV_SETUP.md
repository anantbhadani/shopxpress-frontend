# ShopXpress Frontend Environment Setup

Create a local `.env` file in the frontend repository root when developing locally. **Never commit `.env` to Git or include it in source archives.**

## Variables

```env
VITE_API_URL=http://localhost:5000/api
VITE_FIREBASE_API_KEY=your-firebase-web-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
```

### Firebase client configuration

Obtain these values from **Firebase Console → Project settings → Your apps**.

- Required variables: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`.
- Optional variables: `VITE_FIREBASE_DATABASE_URL`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`.
- If required Firebase variables are missing at runtime, `src/firebase.js` captures the validation result from `src/config/env.js` and `src/App.js` renders an actionable configuration error notice instead of crashing before React mounts.
- **Security note**: Firebase Web App configuration is public client-side configuration—not a secret and not a substitute for Firebase Authentication rules, Firestore/Storage security rules, or server-side authorization. Restrict the Firebase Web API key in Google Cloud / Firebase Console to the required APIs and allowed HTTP referrers, and never place a Firebase Admin service-account JSON or private key in this frontend repository.

## Development vs. production API defaults

API base URL resolution lives in `src/config/env.js` (`resolveApiUrl`):
- When `VITE_API_URL` is set, trailing slashes are stripped and the URL is validated (`http(s)://...` or root-relative `/...`).
- When `VITE_API_URL` is omitted in **Vite development mode** (`import.meta.env.DEV === true`), it defaults to `http://localhost:5000/api`.
- When `VITE_API_URL` is omitted in **production builds**, it defaults to `https://shopxpress-backend.onrender.com/api` and **never** falls back implicitly to `localhost`.

## Production build

Set `VITE_API_URL` and all required `VITE_FIREBASE_*` variables (e.g. via GitHub Actions repository variables/secrets) before running `npm run build`:

```env
VITE_API_URL=https://YOUR-BACKEND-HOST/api
```

Vite embeds `VITE_*` values into the static bundle in `dist/` at build time. Restart the Vite dev server or rebuild `dist/` after changing environment variables.
