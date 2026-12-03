# ShopXpress — Frontend

ShopXpress is a React-based e-commerce storefront and administration interface. This repository contains the browser application only; the Node.js API is maintained separately in [shopxpress-backend](https://github.com/anantbhadani/shopxpress-backend).

## Project status

**Development / hardening in progress — not production-ready.**

The active repair branch is `fix/main`. The earlier [frontend PR #2](https://github.com/anantbhadani/shopxpress-frontend/pull/2) is closed and unmerged; it still references the former branch name and is not the active review path. No GitHub Pages deployment has been made.

### Implemented functionality

- Public home page at `/`, public product catalogue at `/products`, and sign-in/sign-up at `/login`.
- Responsive ShopXpress visual redesign, custom SVG brand mark/favicon, animated hero, and refreshed catalogue, authentication, cart, checkout, and account screens.
- Firebase client authentication; protected API requests use Firebase ID tokens in the Authorization header.
- Customer/admin route guards read verified Firebase token claims for navigation. Backend authorization remains the security boundary.
- Authenticated cart operations: add, decrement, remove, clear, and surfaced API errors.
- Checkout sends delivery details and the selected payment method; the backend derives prices and validates stock.
- Server-authoritative order creation, inventory deduction, cart clearing, order ownership checks, and guarded cancellation.
- Cash on Delivery only. Simulated card, UPI, OTP, and fake payment experiences have been removed. No real online payment provider is integrated.
- Admin product/category management and role-aware admin route entry.

## Application routes

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Storefront home |
| `/products` | Public | Product catalogue |
| `/login` | Public | Customer sign-in/sign-up |
| `/admin-login` | Public | Admin sign-in entry |
| `/cart` | Authenticated customer | Shopping cart |
| `/checkout` | Authenticated customer | COD checkout |
| `/user-dashboard` | Authenticated customer | Profile and order history |
| `/orders/:orderId` | Authenticated customer | Order details |
| `/admin-dashboard` | Admin claim required | Admin management |
| `/dashboard` | Redirect | Customer dashboard |

## Technology

- React 19 and Create React App / React Scripts 5
- React Router 7
- Firebase Web SDK
- Zustand and Axios
- Material UI, Bootstrap, Tailwind CSS, Styled Components
- Framer Motion and React Toastify

## Requirements and local setup

- Node.js 20 LTS recommended
- npm
- Firebase project with Email/Password Authentication enabled
- ShopXpress backend API available

```bash
npm ci
cp .env.example .env
# Add the Firebase Web App configuration and API base URL.
npm start
```

Production build:

```bash
npm run build
```

## Environment configuration

See [ENV_SETUP.md](./ENV_SETUP.md) and [.env.example](./.env.example).

- `REACT_APP_API_URL` is the backend API base URL and should end in `/api`.
- `REACT_APP_FIREBASE_*` values are Firebase Web App configuration.
- Create React App embeds `REACT_APP_*` values in the public JavaScript bundle. They are not secrets.
- Never put Firebase Admin service-account credentials, private keys, passwords, private API tokens, or payment-provider secrets in this repository or frontend build variables.
- Restrict the Firebase Web API key in Google Cloud/Firebase settings to the required APIs and allowed web referrers.
- The GitHub Actions build currently compiles the frontend, but empty/missing Firebase build variables are not evidence of a working browser session. Configure the required repository Actions secrets before relying on a deployed build and test the Firebase sign-in flow in a browser.

## Payment behaviour

Checkout supports **Cash on Delivery only**. No card, UPI, OTP, or other online payment provider is configured. The browser must never be trusted to declare a payment completed or provide an authoritative payment ID. A future provider integration must use provider-hosted/tokenized collection and server-side signature/webhook verification before an order can be marked paid.

## Security and privacy

A project-specific [privacy notice draft](./PRIVACY_POLICY_DRAFT.md) has been added. It is explicitly **not ready for publication**: the operator must fill in legal/contact details, hosting regions, retention periods, and deletion procedures, then obtain appropriate review. A working account/data deletion workflow is still outstanding.

- Backend endpoints must authenticate Firebase ID tokens and authorize customer/admin operations server-side.
- Do not use localStorage role flags as proof of identity or authorization.
- Do not store payment-card numbers, CVVs, bank credentials, or OTPs.
- Collect only information needed for account and delivery fulfilment. A clear privacy notice, retention/deletion process, and account/data deletion workflow are still required before public launch.
- Keep Firebase Admin credentials only in the backend's secret manager.
- Review Firebase Authentication authorized domains, Firestore rules, Storage rules, and backend CORS origins before deployment.
- A Firebase Admin private key was previously committed in the backend repository history. Removing the file from the current branch does not revoke the credential or erase historical copies. This remains a release blocker until the credential is revoked/rotated and history is cleaned.

## Verification status — latest repository CI checked 2 December 2026

### Frontend

- Latest completed frontend CI run: [run #127](https://github.com/anantbhadani/shopxpress-frontend/actions/runs/46627819546).
- `npm ci`: passed.
- Production build: **passed**.
- `npm audit --omit=dev --audit-level=high`: **failed** with 34 reported advisories: 21 high, 3 moderate, 9 low, and 1 critical.
- The audit output includes the legacy Create React App / React Scripts 5 build chain because `react-scripts` is currently declared under `dependencies` rather than `devDependencies`. Findings include webpack-related packages, `websocket-driver` (critical), PostCSS, and serialize-javascript. These packages are primarily build/development tooling and are not necessarily shipped in the static bundle, but they remain a local development-server and CI supply-chain risk. A controlled CRA-to-Vite migration and correct dependency classification are required; do not use `npm audit fix --force` blindly.
- The frontend repository currently has no meaningful automated component/browser test suite. Build success is not an end-to-end test.

### Integration and browser testing still outstanding

- Firebase Authentication sign-in, sign-up, token refresh, and logout in a real browser.
- Live API requests against the configured backend.
- Cart merge/restore behaviour across guest and authenticated sessions.
- Full COD checkout, stock contention, cancellation, and admin order lifecycle.
- Accessibility, responsive-device, and browser compatibility review.
- Production security assessment.

## Deployment plan

The intended frontend host is **GitHub Pages**, only after the project is complete and verified. No GitHub Pages workflow or deployment has been enabled yet. Before publishing, configure the repository base path/build output and SPA deep-link fallback (or an appropriate routing strategy), provide Firebase Web App configuration at build time, and set `REACT_APP_API_URL` to the separately hosted backend.

GitHub Pages hosts static frontend files only. It cannot run this Node.js/Express API; the backend must remain on a supported Node.js host.

Vercel's Git integration is external to source code. To stop Vercel deployment attempts and related emails, disconnect this repository from the Vercel project in the Vercel dashboard under **Project Settings → Git**. Removing Vercel files or strings from GitHub does not disable an account-level integration. This repository work has not performed that dashboard action.

## Phase history

### Phase 1 — repository and credential hygiene
- Removed tracked local environment files from the current hardening branches and added placeholder environment templates and ignore rules.
- Replaced fixed administrator provisioning credentials with runtime environment variables.
- Rewrote setup/security documentation.
- **Outstanding:** the Firebase Admin private key previously committed remains exposed in Git history until revoked/rotated and history cleaned.

### Phase 2 — authentication and cart
- Standardized protected API calls on Firebase ID tokens in the Authorization header.
- Uses verified Firebase custom claims for server-side admin role checks.
- Removed duplicate browser-side account creation after backend signup.
- Added authenticated cart endpoints and frontend cart handling with surfaced errors.

### Phase 3 — order and inventory integrity
- Backend derives product names/prices from current product documents rather than trusting browser-supplied prices.
- Order creation validates address/quantity, checks stock, creates the order, decrements stock, and clears the server cart in a Firestore transaction.
- COD is the only accepted checkout method; browser-supplied payment status/IDs are not accepted as proof of payment.
- Cancellation checks ownership and status and restores stock only once.
- Live Firestore transaction/concurrency behaviour still needs integration testing.

### Phase 4 — payment and privacy hardening
- Removed simulated payment UI and backend demo card/OTP/payment endpoints.
- Checkout remains COD-only until a real payment provider is selected and integrated securely.
- Backend CORS is configured using exact origins; the future GitHub Pages origin must be added to backend `FRONTEND_URL`.
- Request body limits, proxy-hop configuration, reduced error detail, profile validation, and profile image signature checks were added.
- Dependency auditing is active. The latest verified frontend audit remains failing with 34 advisories (9 low, 3 moderate, 21 high, 1 critical); remediation is still required.
- Privacy retention/deletion controls, browser end-to-end tests, live Firebase integration tests, and historical credential revocation remain required before launch.

## Related repositories and review

- Backend: [shopxpress-backend](https://github.com/anantbhadani/shopxpress-backend)
- Frontend security PR: [#2](https://github.com/anantbhadani/shopxpress-frontend/pull/2)
- Backend security PR: [#2](https://github.com/anantbhadani/shopxpress-backend/pull/2)


## Maintenance status update — 3 December 2026

The active repair branch is `fix/main`; PR #2 is closed and unmerged, and its head still references the former branch name. CI push triggers now include `main` and `fix/main`. The repository still contains the extra `hardening/phase-1-security` branch; it has not been deleted, so the required two-branch state is **not yet achieved**.

### Remaining work (not represented as completed)

- CRA-to-Vite migration and lockfile regeneration are not complete. The current application still uses React Scripts 5 and `REACT_APP_*` environment variables.
- Frontend CI currently installs successfully and builds successfully, but the dependency audit fails with 34 advisories (9 low, 3 moderate, 21 high, 1 critical) in the last verified run. CodeQL workflow completed successfully; that does not assert zero alerts.
- No meaningful automated frontend component or browser test suite is configured.
- Backend product catalogue pagination is not implemented; the current controller loads the collection and filters/sorts in memory.
- Live Firebase/Firestore/Storage integration, concurrent inventory/order tests, deployed Firebase rules verification, browser E2E and accessibility testing remain outstanding.
- The privacy notice remains a draft and account/data deletion and retention implementation are outstanding.
- The historical Firebase Admin credential issue remains unresolved by explicit scope; rotation and history cleanup are excluded from this repair.

The backend CI run previously verified 27 passing Node tests and a clean production dependency audit. New CI runs triggered by the latest workflow edits must be checked before treating those checks as the current result. No merge or deployment is performed by this branch.


### Phase 1 work log — 3 December 2026

- Rechecked the `fix/main` branch and confirmed the app still uses Create React App / React Scripts 5; Vite migration is not complete.
- Added `AGENTS.md` with branch, safety, phase, and validation instructions.
- Updated the frontend CI push branch filter to include `fix/main` (and retained `main`); the build environment still uses CRA `REACT_APP_*` variables until the Vite migration is implemented.
- No application runtime files or dependency manifest have been changed in this phase yet. The npm lockfile must be regenerated by npm, not edited by hand; clean-install, dev-server, build, route, and asset validation remain pending.
