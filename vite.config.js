import { defineConfig, transformWithEsbuild } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Allows JSX syntax inside existing `.js` source files during the CRA-to-Vite
 * migration without renaming every component/page file.
 */
function jsxInJsFiles() {
  return {
    name: "treat-js-files-as-jsx",
    async transform(code, id) {
      if (!/src[\\/].*\.js$/.test(id)) return null;
      return transformWithEsbuild(code, id, {
        loader: "jsx",
        jsx: "automatic",
      });
    },
  };
}

function normalizeVisitorIp(rawIp) {
  if (!rawIp) return "unknown";
  if (rawIp === "::1") return "127.0.0.1 (localhost)";
  return rawIp.startsWith("::ffff:") ? rawIp.slice(7) : rawIp;
}

function formatVisitorDevice(userAgent = "") {
  const os = /iPhone/i.test(userAgent)
    ? "iPhone"
    : /iPad/i.test(userAgent)
      ? "iPad"
      : /Android/i.test(userAgent)
        ? "Android"
        : /Windows/i.test(userAgent)
          ? "Windows"
          : /Macintosh|Mac OS/i.test(userAgent)
            ? "macOS"
            : /Linux/i.test(userAgent)
              ? "Linux"
              : "Unknown OS";

  const browser = /Edg\//i.test(userAgent)
    ? "Edge"
    : /OPR\//i.test(userAgent)
      ? "Opera"
      : /Chrome|CriOS/i.test(userAgent)
        ? "Chrome"
        : /Firefox|FxiOS/i.test(userAgent)
          ? "Firefox"
          : /Safari/i.test(userAgent)
            ? "Safari"
            : "Browser";

  return `${os} / ${browser}`;
}

/**
 * Prints a clean one-line access log in the terminal whenever a client opens
 * the storefront URL over localhost or LAN (`--host`).
 */
function visitorAccessLogger() {
  const attachMiddleware = (server) => {
    server.middlewares.use((req, _res, next) => {
      if (req.method === "GET") {
        const url = (req.originalUrl || req.url || "").split("?")[0];
        const accept = String(req.headers.accept || "");
        const isInternalOrAsset =
          url.startsWith("/@") ||
          url.startsWith("/node_modules") ||
          url.startsWith("/src/") ||
          /\.(js|jsx|ts|tsx|css|png|jpe?g|svg|ico|woff2?|json|map)$/i.test(url);

        if (!isInternalOrAsset && accept.includes("text/html")) {
          const rawIp =
            String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
            req.socket?.remoteAddress;
          const ip = normalizeVisitorIp(rawIp);
          const device = formatVisitorDevice(req.headers["user-agent"] || "");
          const time = new Date().toLocaleTimeString();
          console.log(
            `[CLIENT VISIT] ${time} | IP: ${ip} | Device: ${device} | Path: ${req.originalUrl || req.url}`
          );
        }
      }
      next();
    });
  };

  return {
    name: "visitor-access-logger",
    configureServer: attachMiddleware,
    configurePreviewServer: attachMiddleware,
  };
}

export default defineConfig({
  base: "/shopxpress-frontend/",
  plugins: [jsxInJsFiles(), react(), visitorAccessLogger()],
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        ".js": "jsx",
      },
    },
  },
  server: {
    host: true,
    port: 3000,
    open: false,
    allowedHosts: true,
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
        xfwd: true,
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.setHeader("origin", "http://localhost:3000");
          });
        },
      },
    },
  },
  preview: {
    host: true,
    port: 3000,
    allowedHosts: true,
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
        xfwd: true,
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.setHeader("origin", "http://localhost:3000");
          });
        },
      },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/setupTests.js",
    css: false,
  },
});
