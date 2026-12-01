# ShopXpress — Frontend

React single-page storefront and admin interface for the ShopXpress e-commerce application.

## Current project status

This repository contains the customer storefront, Firebase client authentication, product browsing, cart UI, checkout, user dashboard, and admin interface. The application is under hardening. Payment screens currently include simulated/demo flows and must not be represented as real payment processing.

## Technology

- React 19 and React Scripts 5
- React Router
- Firebase Web SDK
- Zustand for cart state
- Axios for API requests
- Material UI, Bootstrap, Tailwind CSS, Styled Components
- React Toastify

## Features

- Customer sign-up and sign-in using Firebase Authentication
- Product catalogue, search, sorting, category and stock filters
- Product details and reviews
- Cart and checkout interface
- Order history and profile pages
- Admin product and order management screens
- Responsive layouts and toast notifications

Feature availability depends on a correctly configured backend and Firebase project. See the known limitations below.

## Repository structure

```text
src/
  api/             API helpers
  components/      Reusable UI and route guards
  context/         Authentication context
  pages/           Storefront, cart, checkout, profile and admin pages
  store/           Zustand cart store
  styles/          Application styles
  firebase.js      Firebase Web SDK initialization
  App.js           Application root
  AppRouter.js     Route configuration
public/            Static assets
```

## Requirements

- Node.js 18 or later (use a currently supported LTS release)
- npm
- A Firebase project with Email/Password Authentication enabled
- ShopXpress backend API configured and running

## Local setup

1. Clone this repository and enter its directory.
2. Install dependencies:

   ```bash
   npm ci
   ```

3. Copy `.env.example` to `.env` and fill in your Firebase web-app configuration and API URL.
4. Start the development server:

   ```bash
   npm start
   ```

5. Create a production build:

   ```bash
   npm run build
   ```

## Configuration

See [ENV_SETUP.md](./ENV_SETUP.md) and [.env.example](./.env.example).

All `REACT_APP_*` values are embedded in the browser bundle. They are configuration, not secrets. Do not place service-account private keys, passwords, private API tokens, or payment credentials in frontend environment variables.

## Backend

The frontend expects the ShopXpress backend API. Configure `REACT_APP_API_URL` to the backend base URL ending in `/api`. See the backend repository README for server setup and API configuration.

## Payment and security limitations

- Checkout currently supports Cash on Delivery only. Simulated card/OTP UI and backend endpoints have been removed; no real payment provider is integrated.
- Never collect or submit real card numbers, CVVs, OTPs, or bank credentials until a compliant, provider-hosted payment flow is implemented.
- Frontend route guards improve navigation only. Backend authorization must enforce every protected operation.
- Do not trust localStorage role or authentication flags as proof of identity.

## Tests

Run:

```bash
npm test -- --watchAll=false
npm run build
```

The repository currently has limited automated test coverage. A passing build does not establish that checkout, payment, inventory, or authentication flows are production-safe.

## Deployment

This repository is a React SPA. GitHub Pages deployment requires a configured build-and-publish workflow, correct public path/routing fallback, and production environment variables at build time. Deployment will be configured only after backend and frontend fixes and verification are complete.

## Current hardening work

Phase 1 is being developed on `hardening/phase-1-security`. The tracked local `.env` was removed from this branch and `.env.example` now contains placeholders only. The setup guide no longer contains project-specific Firebase configuration. Protected API calls must use a Firebase ID token; localStorage flags are not an authorization boundary.

Phase 2 standardizes frontend identity on Firebase ID-token state, removes the duplicate browser-side account creation after backend signup, checks admin access using verified token claims, and sends ID tokens explicitly with cart requests. Cart errors now propagate to the UI instead of showing success after failed requests. The backend cart API distinguishes decrementing a quantity from removing the entire item.

Review the branch and pull request before merging. Checkout/order integrity, payment-provider verification, full automated tests, and GitHub Pages deployment remain subsequent work. These changes have not yet been validated with a live Firebase/Firestore integration.

## Phase 3 — checkout and order handling

Checkout now submits only the shipping address and Cash on Delivery selection. Online card/UPI options are hidden until a real provider integration is available; browser-generated payment IDs and client-declared payment statuses are not valid proof of payment. The backend is authoritative for product prices, stock, tax, shipping, order totals, and inventory updates; the success message displays the persisted server-calculated order total. The cart summary includes the fixed shipping charge used by the order API.

Order cancellation uses the authenticated order endpoint and the shared configured API base URL. Successful order creation clears the local cart cache after the backend atomically clears the Firestore cart. These changes still require live Firebase/Firestore checkout testing.


## Phase 4 — payment and privacy hardening

The checkout interface now offers Cash on Delivery only. The backend no longer contains demo card-generation, OTP-verification, or fake payment-processing endpoints. Backend CORS is exact-origin based; configure the eventual GitHub Pages origin through FRONTEND_URL. Error responses avoid returning stack traces and request data.

## Storefront refresh — public home and visual redesign

The root route (`/`) is now a public ShopXpress storefront rather than a login screen. Visitors can explore the home page and product catalogue before creating an account. Sign-in and sign-up live at `/login`; cart, checkout, account and order actions remain protected. Guests who try to add a product are directed to sign in and returned to the catalogue afterward.

The refreshed experience introduces a responsive navigation bar, custom ShopXpress SVG brand mark and favicon, a warm high-energy storefront hero, animated product-shopping illustration, editorial discovery panels, responsive product cards, redesigned authentication screen, and a consistent visual treatment for cart, checkout and account pages. Motion respects the operating system's reduced-motion preference.

The new look uses DM Sans and Manrope with a warm cream, charcoal and energetic coral/orange palette. Google Fonts are loaded externally with system fallbacks.
