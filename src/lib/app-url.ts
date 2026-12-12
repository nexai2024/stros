import { headers } from "next/headers";

function normalizeOrigin(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function isLocalhost(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(url);
}

/**
 * Synchronous base URL from environment variables.
 * In production, prefers real deployment URLs over any baked-in localhost value.
 */
export function getEnvAppUrl(): string {
  const candidates = [
    normalizeOrigin(process.env.APP_URL),
    normalizeOrigin(process.env.BETTER_AUTH_URL),
    normalizeOrigin(process.env.NEXT_PUBLIC_APP_URL),
    normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL),
    normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL),
    normalizeOrigin(process.env.VERCEL_URL),
  ].filter((u): u is string => Boolean(u));

  if (process.env.NODE_ENV === "production") {
    const nonLocal = candidates.find((u) => !isLocalhost(u));
    if (nonLocal) return nonLocal;
  }

  return candidates[0] ?? "http://localhost:3000";
}

/**
 * Request-aware base URL. Reads the live `x-forwarded-host` / `host` header so
 * production domains always resolve accurately without relying on build-time
 * `NEXT_PUBLIC_APP_URL`.
 */
export async function getRequestAppUrl(): Promise<string> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) {
      const cleanHost = host.split(",")[0].trim();
      const protoHeader = h.get("x-forwarded-proto")?.split(",")[0].trim();
      const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(
        cleanHost
      );
      const proto = protoHeader || (isLocal ? "http" : "https");
      return `${proto}://${cleanHost}`;
    }
  } catch {
    // Called outside a request context (e.g., build/prerender) — fall back to env.
  }

  return getEnvAppUrl();
}
