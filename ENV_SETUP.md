# ShopXpress Frontend Environment Setup

Create a local `.env` file in the frontend repository root. Do not commit it.

## Required variables

```env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_FIREBASE_API_KEY=your-firebase-web-api-key
REACT_APP_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
REACT_APP_FIREBASE_DATABASE_URL=
REACT_APP_FIREBASE_PROJECT_ID=your-project-id
REACT_APP_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
REACT_APP_FIREBASE_APP_ID=your-app-id
REACT_APP_FIREBASE_MEASUREMENT_ID=
```

Use the Firebase web-app configuration from Firebase Console > Project settings > Your apps.
Firebase web configuration is client-side configuration, not a service-account credential. Restrict its API key to the APIs and HTTP referrers required by this application. Never place a Firebase Admin service-account JSON file or private key in this frontend repository.

## Production build

Set `REACT_APP_API_URL` to the deployed backend API base URL before building, for example:

```env
REACT_APP_API_URL=https://YOUR-BACKEND-HOST/api
```

Create React App embeds `REACT_APP_*` values into the static bundle at build time. They are visible to users; never use them for secrets.

After changing environment variables, restart the development server or rebuild the production bundle.
