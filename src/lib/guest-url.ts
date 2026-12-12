/**
 * Build guest-page URLs. When the workspace has a white-label domain, all
 * QR codes, emails and links use it. Otherwise they use the live request origin
 * (in server components/actions) or the configured app URL.
 */

import { getEnvAppUrl, getRequestAppUrl } from "@/lib/app-url";

function customDomainOrigin(org: { customDomain: string | null }): string | null {
  const domain = org.customDomain
    ?.trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  return domain ? `https://${domain}` : null;
}

export function orgGuestBaseUrl(org: { customDomain: string | null }): string {
  return customDomainOrigin(org) ?? getEnvAppUrl();
}

export async function resolveOrgGuestBaseUrl(org: {
  customDomain: string | null;
}): Promise<string> {
  return customDomainOrigin(org) ?? (await getRequestAppUrl());
}

export function guestUrl(
  org: { customDomain: string | null },
  path: string
): string {
  return `${orgGuestBaseUrl(org)}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function resolveGuestUrl(
  org: { customDomain: string | null },
  path: string
): Promise<string> {
  const base = await resolveOrgGuestBaseUrl(org);
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Basic domain check: one or more labels, a dot, and a 2+ letter TLD. */
export function isValidDomain(value: string): boolean {
  if (!value) return true; // empty means "use the app URL"
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(
    value
  );
}
