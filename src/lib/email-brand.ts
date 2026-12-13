/**
 * Shared header and footer for every HTML email the app sends, so a guest sees
 * the same Roomkey mark in the inbox as on the guest page.
 */

import { BRAND } from "@/lib/brand";

const FALLBACK_URL = "https://roomkey.app";

/** Absolute logo URL: email clients cannot load relative paths. */
export function emailLogoUrl(baseUrl: string | null | undefined): string {
  const base = (baseUrl ?? FALLBACK_URL).replace(/\/+$/, "");
  return `${base}${BRAND.lockup}`;
}

/** Logo block. Email clients need an explicit width and alt text. */
export function emailHeader(baseUrl: string | null | undefined): string {
  return `<div style="margin-bottom:20px">
    <img src="${emailLogoUrl(baseUrl)}" alt="Roomkey" width="120" style="display:block;width:120px;height:auto;border:0" />
  </div>`;
}

/** "Powered by Roomkey" line. Small print for host and guest email. */
export function emailFooter(baseUrl?: string | null): string {
  const home = (baseUrl ?? FALLBACK_URL).replace(/\/+$/, "");
  return `<p style="color:#8a93a5;font-size:12px;margin-top:28px">
    Sent by ${BRAND.name}. <a href="${home}" style="color:#8a93a5">${home.replace(/^https?:\/\//, "")}</a>
  </p>`;
}
