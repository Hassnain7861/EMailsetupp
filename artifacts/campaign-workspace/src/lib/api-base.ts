import { setBaseUrl } from "@workspace/api-client-react";

/** Default matches Docker/Replit api-server (see Dockerfile PORT=3000). Override with VITE_API_PORT. */
const DEFAULT_API_PORT = "3000";

function trimOrigin(url: string): string {
  return url.replace(/\/+$/, "");
}

/**
 * In dev, call the API directly so requests never depend on Vite’s /api proxy
 * (mis-matched API_PORT causes "Cannot POST /api/...").
 *
 * In prod, static hosts (e.g. `serve`) do not proxy /api — use VITE_API_URL or VITE_API_ORIGIN
 * set at build time, or same-origin if a reverse proxy forwards /api.
 */
export function getApiBaseUrl(): string | null {
  const explicit = import.meta.env.VITE_API_ORIGIN;
  if (explicit !== undefined) {
    const t = String(explicit).trim();
    return t === "" ? null : trimOrigin(t);
  }

  if (import.meta.env.DEV) {
    const port = import.meta.env.VITE_API_PORT ?? DEFAULT_API_PORT;
    if (typeof window !== "undefined" && window.location.hostname) {
      return `http://${window.location.hostname}:${port}`;
    }
    return `http://localhost:${port}`;
  }

  const viteApiUrl = import.meta.env.VITE_API_URL?.trim();
  if (viteApiUrl) {
    try {
      const u = new URL(viteApiUrl);
      return u.origin;
    } catch {
      /* ignore */
    }
  }

  return null;
}

export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  const p = path.startsWith("/") ? path : `/${path}`;
  return base ? `${base}${p}` : p;
}

/** Call once at startup so generated API hooks use the same base as auth-api. */
export function configureApiClient(): void {
  setBaseUrl(getApiBaseUrl());
}
