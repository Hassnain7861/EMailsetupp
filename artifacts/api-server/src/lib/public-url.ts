import type { Request } from "express";

/** Normalize public API origin used in email tracking (no trailing slash, no path). */
export function normalizePublicBaseUrl(raw: string): string {
  const t = raw.trim().replace(/\/+$/, "");
  if (!t) throw new Error("URL is empty");
  let u: URL;
  try {
    u = new URL(t.includes("://") ? t : `https://${t}`);
  } catch {
    throw new Error("Invalid URL");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new Error("URL must be http or https");
  }
  const origin = `${u.protocol}//${u.host}`;
  return origin.replace(/\/+$/, "");
}

function isPlaceholderUrl(raw: string | null | undefined): boolean {
  if (!raw) return true;
  const normalized = raw.trim().toLowerCase();
  return (
    normalized === "https://api.yourdomain.com" ||
    normalized === "https://your-api.example.com"
  );
}

export function requestPublicBaseUrl(req: Request): string {
  const forwardedProto = req.header("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = req.header("x-forwarded-host")?.split(",")[0]?.trim();
  const protocol = forwardedProto || req.protocol || "http";
  const host = forwardedHost || req.header("host");
  if (!host) {
    return defaultPublicBaseUrl();
  }
  return normalizePublicBaseUrl(`${protocol}://${host}`);
}

export function resolvePublicBaseUrl(
  raw: string | null | undefined,
  fallback: string,
): string {
  if (isPlaceholderUrl(raw)) {
    return fallback;
  }
  try {
    return normalizePublicBaseUrl(raw);
  } catch {
    return fallback;
  }
}

export function defaultPublicBaseUrl(): string {
  const env = process.env.APP_PUBLIC_URL?.trim();
  if (env) {
    try {
      return normalizePublicBaseUrl(env);
    } catch {
      /* fall through */
    }
  }
  const port = process.env.PORT || "3000";
  return `http://localhost:${port}`;
}
