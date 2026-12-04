# ShopXpress — Frontend

ShopXpress is a React-based e-commerce storefront and administration interface. This repository contains the browser application only; the Node.js API is maintained separately in [shopxpress-backend](https://github.com/anantbhadani/shopxpress-backend).

## Project status

**Phase 1 (CRA-to-Vite migration & remediation) complete locally on `fix/main` — NOT YET DEPLOYED.**

No GitHub push, pull request merge, or GitHub Pages deployment has been performed.

## Architecture & CRA-to-Vite migration

The frontend has been migrated from Create React App (`react-scripts` 5.0.1) to **Vite 6.4.6** (`@vitejs/plugin-react` 4.7.0) while preserving React 19, React Router 7, Firebase 11, Material UI 6, Axios, Zustand, all routes, business logic, and CSS styling:

- **Build & entry**: Root [index.html](index.html) loads [src/main.jsx](src/main.jsx). [vite.config.js](vite.config.js) includes a `jsxInJsFiles()` transform so existing `.js` source files containing JSX compile without renaming every component.
- **Environment & Firebase validation**: [src/config/env.js](src/config/env.js) centralizes `import.meta.env.VITE_*` parsing and validation. [src/firebase.js](src/firebase.js) captures missing-config errors via `getFirebaseConfigResult()` so [src/App.js](src/App.js) renders an actionable setup error banner rather than crashing before React mounts.
- **Routing & GitHub Pages subpath**: [vite.config.js](vite.config.js) sets `base: "/shopxpress-frontend/"`, [src/App.js](src/App.js) configures `<Router basename={import.meta.env.BASE_URL}>`, and [public/404.html](public/404.html) + [index.html](index.html) implement GitHub Pages SPA deep-link restoration.

## Technology stack

- React 19 (`^19.0.0`) & React DOM 19 (`^19.0.0`)
- Vite 6 (`^6.4.6`) & `@vitejs/plugin-react` (`^4.7.0`)
- React Router DOM 7 (`^7.1.3`)
- Firebase Web SDK 11 (`^11.2.0` → `11.10.0`, using `firebase/app` and `firebase/auth`)
- Material UI 6 (`@mui/material`, `@mui/icons-material`, Emotion)
- Zustand 5, Axios, Framer Motion, React Icons, React Toastify, Bootstrap CSS (`src/pages/Profile.js`)
- Vitest 3 (`^3.2.7`), Testing Library (`@testing-library/react`, `@testing-library/jest-dom`), jsdom, ESLint 9

## Application routes

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Storefront home |
| `/products` | Public | Product catalogue, search, filters, review modal |
| `/login` | Public | Customer sign-in/sign-up |
| `/admin-login` | Public | Admin sign-in entry |
| `/cart` | Authenticated customer | Shopping cart |
| `/checkout` | Authenticated customer | Cash on Delivery checkout |
| `/user-dashboard` | Authenticated customer | Profile and order history |
| `/orders/:orderId` | Authenticated customer | Order details |
| `/admin-dashboard` | Admin claim required | Admin product and order management |
| `/dashboard` | Redirect | Redirects to `/user-dashboard` |

## Requirements

- **Node.js 20 LTS** (`engines.node: ">=20"`, validated on `v20.12.2`)
- **npm** (validated on `10.5.0`)
- Firebase project with Email/Password Authentication enabled
- ShopXpress backend API running locally or remotely

*Note on Node.js version:* CI (`.github/workflows/ci.yml`) targets Node.js 20 LTS to match the verified local validation runtime (`v20.12.2`) and `package.json` `engines.node >=20`.

## Installation

```bash
npm ci
cp .env.example .env
# Populate .env with your Firebase Web App config and VITE_API_URL.
```

Never commit `.env` or include it in release archives.

## Commands

```bash
# Start Vite development server at http://localhost:3000/shopxpress-frontend/
npm run dev

# Run ESLint
npm run lint

# Run Vitest unit & component test suite once
npm test -- --run

# Build production bundle into dist/
npm run build

# Preview production dist/ bundle locally
npm run preview
```

## Firebase & API environment setup

See [ENV_SETUP.md](./ENV_SETUP.md) and [.env.example](./.env.example).

- **Firebase variables**: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` (required), plus optional `VITE_FIREBASE_DATABASE_URL`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`.
  - Firebase browser configuration is client-side configuration, **not** a secret and **not** a substitute for Firebase Security Rules or backend authorization.
- **API variable**: `VITE_API_URL` (e.g. `http://localhost:5000/api` in local dev, `https://shopxpress-backend.onrender.com/api` in production).
  - Production builds never fall back implicitly to `localhost`; if `VITE_API_URL` is omitted in production, it defaults to `https://shopxpress-backend.onrender.com/api`.

## GitHub Pages base-path configuration & deployment status

- **Intended deployment URL**: `https://anantbhadani.github.io/shopxpress-frontend/`
- **Current status**: **Not yet deployed.** No GitHub Pages deployment workflow has been added or executed in Phase 1.
- Before publishing in a later phase:
  1. Supply `VITE_FIREBASE_*` secrets and `VITE_API_URL` at build time.
  2. Configure the backend's `FRONTEND_URL` CORS origin to allow `https://anantbhadani.github.io`.
  3. Verify Firebase Authentication authorized domains include `anantbhadani.github.io`.

## Known limitations & remaining security findings

- **Production dependency audit (`npm audit --omit=dev --audit-level=high`)**: **0 vulnerabilities** (exit `0`). The 4 previously reported high-severity advisories in `firebase` → `@firebase/firestore` → `@grpc/grpc-js <=1.13.5` were remediated via npm `overrides` (`"@grpc/grpc-js": "~1.13.6"`, resolved to `1.13.7`), as `@firebase/firestore` pins `~1.9.0` upstream and this frontend uses only browser `firebase/app` and `firebase/auth` (not Firestore Node gRPC).
- **Full dependency audit (`npm audit`)**: Reports **3 dev-only vulnerabilities** under `vitest@3.2.7` (`@vitest/mocker <=4.1.11` moderate, `tinypool <=2.1.1` critical). `vitest@5` requires Node `>=22.12.0` (above the Node 20 LTS target), and `vitest@4.1.12` triggers an `npm@10.5.0` optional-peer resolution error (`edgesOut`). These dev-only packages are never bundled into `dist/`.
- **ESLint**: Passes with `0 errors` and `4` pre-existing warnings (`src/components/ErrorBoundary.js`, `src/pages/UserDashboard.js`).
- **Untested live E2E paths**: Automated tests (5 files, 22 tests) mock Firebase Auth and Axios HTTP requests; live Firebase Auth sign-in/refresh, live backend API integration, and real headless browser E2E testing remain outstanding.
- **Privacy & historical backend credential**: [PRIVACY_POLICY_DRAFT.md](./PRIVACY_POLICY_DRAFT.md) remains a draft, account/data deletion workflows remain outstanding, and the historical Firebase Admin private key previously committed in the backend repository history remains out of scope for frontend Phase 1.
- **Payment behaviour**: Checkout supports **Cash on Delivery only**.
