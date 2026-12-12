/**
 * Guest unsubscribe tokens. Shared by the sequence emails, campaigns and the
 * public /u/[token] page, so every message has a working opt-out link.
 */

import { db } from "@/prisma/db";
import { getEnvAppUrl } from "@/lib/app-url";

export function appBaseUrl() {
  return getEnvAppUrl();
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
