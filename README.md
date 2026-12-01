# ShopXpress — Frontend

ShopXpress is a React-based e-commerce storefront and administration interface. This repository contains the browser application only; the Node.js API is maintained separately in [shopxpress-backend](https://github.com/anantbhadani/shopxpress-backend).

## Project status

**Development / hardening in progress. Not production-ready yet.**

Current work is being kept on the `security/phase-4-payment-and-privacy` branch and reviewed through [frontend PR #2](https://github.com/anantbhadani/shopxpress-frontend/pull/2). The branch contains the earlier Phase 1–3 work, the storefront redesign, and Phase 4 payment/privacy changes. Nothing has been merged to `main` or deployed from this work.

### Implemented scope

- Public storefront at `/` and public product catalogue at `/products`; sign-in/sign-up at `/login`.
- Responsive ShopXpress branding, custom SVG mark/favicon, animated storefront hero and redesigned catalogue/auth/cart/checkout/account styling.
- Firebase client authentication using Firebase ID tokens for backend API calls.
- Role-aware route guards based on verified Firebase token claims; frontend guards are navigation UX, not a substitute for backend authorization.
- Authenticated cart operations, including add, decrement, remove and clear.
- Server-calculated checkout totals, server-side product price/stock validation, transactional order creation/inventory deduction/cart clearing, and guarded cancellation.
- Cash on Delivery only. Simulated card/UPI/OTP experiences have been removed; no online payment provider is integrated.
- Build and dependency-audit steps in GitHub Actions; weekly Dependabot updates are configured.

## Technology

- React 19 with Create React App / React Scripts 5
- React Router 7
- Firebase Web SDK
- Zustand and Axios
- Material UI, Bootstrap, Tailwind CSS, Styled Components
- Framer Motion and React Toastify

## Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Storefront home |
| `/products` | Public | Product catalogue |
| `/login` | Public | Customer sign-in/sign-up |
| `/admin-login` | Public | Admin sign-in entry |
| `/cart` | Authenticated customer | Cart |
| `/checkout` | Authenticated customer | COD checkout |
| `/user-dashboard` | Authenticated customer | Account and order history |
| `/orders/:orderId` | Authenticated customer | Order details |
| `/admin-dashboard` | Admin claim required | Admin management |
| `/dashboard` | Redirect | Redirects to customer dashboard |

## Requirements

- Node.js 20 LTS recommended
- npm
- Firebase project with Email/Password Authentication enabled
- ShopXpress backend API running and configured

## Local development

```bash
npm ci
cp .env.example .env
# Edit .env with the Firebase Web App configuration and backend API URL.
npm start
```

For a production build:

```bash
npm run build
```

Run frontend tests with:

```bash
npm test -- --watchAll=false
```

## Environment configuration

See [ENV_SETUP.md](./ENV_SETUP.md) and [.env.example](./.env.example).

- `REACT_APP_API_URL` is the backend API base URL ending in `/api`.
- `REACT_APP_FIREBASE_*` values are Firebase Web App configuration.
- Create React App embeds `REACT_APP_*` values into the public JavaScript bundle. They are not secrets.
- Never put Firebase Admin service-account credentials, private keys, passwords, private API tokens, or payment-provider secrets in this repository or frontend environment variables.
- Restrict the Firebase Web API key in Google Cloud/Firebase settings to the APIs and web referrers required by the app.

## Payment behaviour

Checkout currently supports **Cash on Delivery only**. No card, UPI, OTP, or other online payment provider is configured. The browser must never be trusted to declare an online payment completed or to supply an authoritative payment ID. A future provider integration must use provider-hosted/tokenized collection and server-side signature/webhook verification before an order is marked paid.

## Security and privacy

- Backend endpoints must authenticate Firebase ID tokens and authorize customer/admin operations server-side.
- Do not use localStorage role flags as proof of identity or authorization. Firebase ID tokens are obtained from the Firebase SDK for authenticated API calls rather than duplicated into localStorage.
- Do not store payment-card numbers, CVVs, bank credentials, or OTPs.
- Collect only information needed for account and delivery fulfilment; provide a clear privacy notice, retention/deletion process, and account/data deletion workflow before public launch.
- Keep Firebase Admin credentials only in the backend's secret manager.
- Review Firebase Authentication authorized domains, Firestore rules, Storage rules, and API CORS origins before deployment.
- Dependency auditing is currently reporting unresolved advisories; see CI and the open PR before release.

## Testing and known limitations

The backend currently has 18 passing automated unit tests for token/role middleware, order validation, server-side pricing, inventory deduction, payment-method rejection, order ownership, and cancellation idempotency. These are not live Firebase/Firestore integration tests.

The syntax error in `src/components/SearchAndFilter.js` has been corrected. The subsequent frontend CI build completed successfully. The dependency audit still reports 74 advisories in the current lockfile (12 low, 16 moderate, 40 high, 6 critical), so the workflow remains red even when the build step passes. A non-breaking dependency refresh has updated and committed the frontend `package-lock.json` on the security branch (Axios and React Router are now on patched versions). The latest PR-triggered CI check is awaiting GitHub Actions approval, so the post-refresh audit result is not yet verified. Create React App / React Scripts 5 remains a vulnerable legacy build-tool chain and still needs a controlled Vite migration. The next dependency task is a controlled CRA-to-Vite migration plus patched runtime dependencies; do not hide build-tool advisories by simply excluding them from the audit. The legacy Create React App toolchain may require a planned migration to Vite to fully remove its vulnerable build dependencies. Do not use `npm audit fix --force` blindly.

No complete browser end-to-end test suite, live Firebase checkout test, accessibility audit, or production security assessment has been completed.

## Deployment plan

The intended frontend host is **GitHub Pages**, after the project is complete and verified. No GitHub Pages deployment is configured or performed yet. Before publishing, configure the repository base path/build output and SPA deep-link fallback (or an appropriate routing strategy), provide build-time Firebase Web App configuration, and set `REACT_APP_API_URL` to the separately hosted backend.

GitHub Pages hosts static frontend files only. It cannot run this Node.js/Express API; the backend must remain on a suitable Node.js host.

Vercel's Git integration is external to source code. To stop Vercel deployment attempts and related emails, disconnect the repository from the Vercel project in the Vercel dashboard under **Project Settings → Git**. Removing Vercel files or strings from GitHub does not disable an account-level integration. This repository work has not performed that dashboard action.

## Phase history

### Phase 1 — repository and credential hygiene
- Removed the tracked local `.env` from the current hardening branch and added placeholder environment templates and ignore rules.
- Replaced fixed administrator provisioning credentials with runtime environment variables.
- Rewrote setup/security documentation.
- **Important:** deleting a secret from the latest tree does not remove it from Git history. A Firebase Admin private key was previously committed; the exposure remains unresolved until the key is revoked/rotated and repository history is cleaned. Do not treat this branch as safe for production while that remains outstanding.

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
- Dependency audits are active but currently failing; remediation remains in progress.

## Review

- Frontend security PR: [#2](https://github.com/anantbhadani/shopxpress-frontend/pull/2)
- Backend security PR: [#2](https://github.com/anantbhadani/shopxpress-backend/pull/2)
