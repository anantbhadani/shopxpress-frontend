# Agent Instructions — ShopXpress Frontend

## Repository workflow
- The active repair branch is `fix/main`. Make all repair commits to this branch unless the user explicitly changes the target.
- Never commit to `main`, merge a pull request, push to GitHub, or deploy without the user's explicit approval.
- Preserve existing product behavior and visual direction. Avoid unrelated redesigns during technical remediation.
- Inspect current repository files before editing; do not rely on old reports when the project may have changed.
- After each phase, update this file and `README.md` with verified status, changed paths, test commands/results, and outstanding risks.
- Do not report a test, build, audit, or browser check as passed unless it was actually run and its result inspected.

## Security and scope
- Never commit `.env` files, credentials, tokens, private keys, or customer data, and never include `.env`, `node_modules/`, or `dist/` in source ZIP deliverables.
- Keep public Firebase Web configuration distinct from backend service-account credentials. Remember that Firebase Web config is client-side config, not a substitute for Firebase Security Rules.
- Never fabricate `package-lock.json`; always regenerate it with `npm`.
- Credential rotation and Git-history cleanup are explicitly out of scope unless authorized. Continue to document the unresolved historical backend credential risk without attempting rotation.

## Vite architecture & conventions
- **Build tool**: Vite `6.4.6` + `@vitejs/plugin-react` `4.7.0` (`vite.config.js`), configured with `base: "/shopxpress-frontend/"` and `build.outDir: "dist"`.
- **Entry points**: Root `index.html` loads `/src/main.jsx`. A `jsxInJsFiles()` Vite plugin compiles JSX inside existing `.js` source files.
- **GitHub Pages SPA routing**: `BrowserRouter` in `src/App.js` uses `basename={import.meta.env.BASE_URL}`. `public/404.html` encodes deep-linked paths into `?/...` and `index.html` restores them via `window.history.replaceState`.
- **Environment variables**: All client environment variables use `import.meta.env.VITE_*` and are validated centrally in `src/config/env.js`:
  - `VITE_API_URL`: defaults to `http://localhost:5000/api` only in Vite dev mode (`import.meta.env.DEV`), and `https://shopxpress-backend.onrender.com/api` in production builds (never `localhost` implicitly in production).
  - Required Firebase Web App variables: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`.
  - Optional Firebase variables: `VITE_FIREBASE_DATABASE_URL`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`.
  - Missing Firebase config is captured in `src/firebase.js` (`firebaseInitError`) and displayed as an actionable setup error UI in `src/App.js`.
- **Dependency remediation**: `package.json` includes `"overrides": { "@grpc/grpc-js": "~1.13.6" }` (resolved to `1.13.7`) to patch GHSA-m9gg-hp2v-232j and GHSA-f596-whhp-79r4 under `firebase@11.10.0` → `@firebase/firestore@4.8.0`.
- **CI runtime**: `.github/workflows/ci.yml` uses Node.js 20 LTS (matching verified local Node `v20.12.2` and `engines.node >=20`), runs `npm ci`, `npm run lint`, `npm test -- --run`, `npm audit --omit=dev --audit-level=high`, and `npm run build` (without `if: always()`, so CI fails honestly on any failed check).

## Verified Phase 1 remediation results
- **Status**: Phase 1 CRA-to-Vite remediation **COMPLETE** locally (not pushed to GitHub or deployed).
- Validated from a clean environment (`.env`, `node_modules/`, `dist/` cleared before `npm ci`) on Node `v20.12.2` / npm `10.5.0`:
  - `npm ci`: passed (508 packages).
  - `npm run lint`: passed (`0 errors`, `4` pre-existing warnings in `ErrorBoundary.js` and `UserDashboard.js`).
  - `npm test -- --run`: passed (`5` test files, `22/22` tests passed, `0` failed, `0` skipped).
  - `npm run build`: passed in `30.70s` (`dist/` verified via `vite preview` at `http://localhost:4173/shopxpress-frontend/`).
  - `npm audit --omit=dev --audit-level=high`: **passed** (`found 0 vulnerabilities`, exit `0`).
  - `npm audit`: exit `1` with **3 dev-only vulnerabilities** under `vitest@3.2.7` (`@vitest/mocker` moderate, `tinypool` critical).

## Outstanding risks
- Dev-only `vitest@3.2.7` audit findings remain until the project Node baseline upgrades to `>=22.12.0` for `vitest@5`.
- Live browser E2E testing against a real Firebase project and running backend API has not been executed.
- CI workflows have not run on GitHub yet (no push performed).
