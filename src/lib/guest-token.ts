/**
 * Guest unsubscribe tokens. Shared by the sequence emails, campaigns and the
 * public /u/[token] page, so every message has a working opt-out link.
 */

import { db } from "@/prisma/db";

export function appBaseUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000"
  );
}

export function unsubscribeUrl(token: string) {
  return `${appBaseUrl()}/u/${token}`;
}

/** Return the guest's unsubscribe token, creating one on first use. */
export async function ensureUnsubscribeToken(
  guestId: string
): Promise<string | null> {
  const guest = await db.orm.public.Guest.where({ id: guestId }).first();
  if (!guest) return null;
  if (guest.unsubscribeToken) return guest.unsubscribeToken;

  const token = crypto.randomUUID().replace(/-/g, "");
  await db.orm.public.Guest.where({ id: guestId }).update({
    unsubscribeToken: token,
  });
  return token;
}
