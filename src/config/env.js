const DEFAULT_DEV_API_URL = "http://localhost:5000/api";
const DEFAULT_PROD_API_URL = "https://shopxpress-backend.onrender.com/api";

const REQUIRED_FIREBASE_VARS = [
  ["apiKey", "VITE_FIREBASE_API_KEY"],
  ["authDomain", "VITE_FIREBASE_AUTH_DOMAIN"],
  ["projectId", "VITE_FIREBASE_PROJECT_ID"],
  ["appId", "VITE_FIREBASE_APP_ID"],
];

const isLocalHostname = (hostname = "") =>
  ["localhost", "127.0.0.1", ""].includes(String(hostname).toLowerCase());

/**
 * Resolves and validates the backend API base URL from Vite environment
 * variables. Development mode defaults to localhost on the host machine and
 * automatically uses Vite's "/api" proxy when accessed from a LAN or tunnel URL.
 */
export function resolveApiUrl(env = import.meta.env) {
  const raw = typeof env?.VITE_API_URL === "string" ? env.VITE_API_URL.trim() : "";
  const isDev = Boolean(env?.DEV) && env?.MODE !== "production";
  const browserHost =
    typeof window !== "undefined" ? window.location?.hostname || "" : "";
  const accessedRemotelyInDev = isDev && !isLocalHostname(browserHost);

  if (!raw) {
    if (accessedRemotelyInDev) {
      return "/api";
    }
    const fallback = isDev ? DEFAULT_DEV_API_URL : DEFAULT_PROD_API_URL;
    if (typeof console !== "undefined" && env?.MODE !== "test") {
      console.warn(
        `VITE_API_URL is not set; defaulting to ${fallback}. Set VITE_API_URL in .env or build secrets.`
      );
    }
    return fallback;
  }

  const normalized = raw.replace(/\/+$/, "");
  if (!/^https?:\/\/.+/i.test(normalized) && !normalized.startsWith("/")) {
    throw new Error(
      `Invalid VITE_API_URL "${raw}". Expected an http(s) URL (for example http://localhost:5000/api) or a root-relative path.`
    );
  }

  const pointsToLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(normalized);
  if (accessedRemotelyInDev && pointsToLocalhost) {
    return "/api";
  }

  if (
    env?.PROD &&
    !env?.DEV &&
    pointsToLocalhost &&
    typeof console !== "undefined"
  ) {
    console.warn(
      `VITE_API_URL is set to a local host (${normalized}) in a production build.`
    );
  }

  return normalized;
}

/**
 * Reads and validates Firebase Web App configuration without throwing,
 * allowing UI components to render an actionable setup error when missing.
 */
export function getFirebaseConfigResult(env = import.meta.env) {
  const read = (key) => (typeof env?.[key] === "string" ? env[key].trim() : "");

  const config = {
    apiKey: read("VITE_FIREBASE_API_KEY"),
    authDomain: read("VITE_FIREBASE_AUTH_DOMAIN"),
    projectId: read("VITE_FIREBASE_PROJECT_ID"),
    appId: read("VITE_FIREBASE_APP_ID"),
  };

  const databaseURL = read("VITE_FIREBASE_DATABASE_URL");
  const storageBucket = read("VITE_FIREBASE_STORAGE_BUCKET");
  const messagingSenderId = read("VITE_FIREBASE_MESSAGING_SENDER_ID");

  if (databaseURL) config.databaseURL = databaseURL;
  if (storageBucket) config.storageBucket = storageBucket;
  if (messagingSenderId) config.messagingSenderId = messagingSenderId;

  const missing = REQUIRED_FIREBASE_VARS
    .filter(([key]) => !config[key])
    .map(([, envName]) => envName);

  if (missing.length > 0) {
    return {
      config: null,
      missing,
      error: new Error(
        `Firebase client configuration is incomplete. Missing required environment variable(s): ${missing.join(", ")}. Copy .env.example to .env for local development or configure VITE_FIREBASE_* build variables for production.`
      ),
    };
  }

  return { config, missing: [], error: null };
}

/**
 * Reads and validates the Firebase Web App configuration from Vite
 * environment variables, throwing a descriptive error if incomplete.
 */
export function getFirebaseConfig(env = import.meta.env) {
  const result = getFirebaseConfigResult(env);
  if (result.error) {
    throw result.error;
  }
  return result.config;
}

export const API_URL = resolveApiUrl();
