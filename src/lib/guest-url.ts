/**
 * Build guest-page URLs. When the workspace has a white-label domain, all
 * QR codes, emails and links use it. Otherwise they use the app URL.
 */

export function orgGuestBaseUrl(org: { customDomain: string | null }): string {
  const domain = org.customDomain?.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (domain) return `https://${domain}`;

  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000"
  );
}

export function guestUrl(
  org: { customDomain: string | null },
  path: string
): string {
  return `${orgGuestBaseUrl(org)}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Basic domain check: one or more labels, a dot, and a 2+ letter TLD. */
export function isValidDomain(value: string): boolean {
  if (!value) return true; // empty means "use the app URL"
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(
    value
  );
}
