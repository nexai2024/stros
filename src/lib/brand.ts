/**
 * Roomkey brand tokens. One source for colours, fonts and logo paths so the
 * app, guest pages, emails and the QR cards stay the same.
 */

export const BRAND = {
  name: "Roomkey",
  navy: "#1B2A4A",
  coral: "#F26B4E",
  slate: "#5B6B85",
  cream: "#F7F5F2",
  font: "Geist",
  mark: "/brand/roomkey-mark.png",
  markDark: "/brand/roomkey-mark-dark.png",
  lockup: "/brand/roomkey-lockup.png",
  lockupDark: "/brand/roomkey-lockup-dark.png",
  social: "/brand/roomkey-social.png",
} as const;

/** Pick the guest page colour from the brand when the host has no custom one. */
export function guestBrandColor(value: string | null | undefined): string {
  const color = (value ?? "").trim();
  if (!color) return BRAND.navy;
  // The old default blue is not part of the brand any more.
  if (color.toLowerCase() === "#3b82f6") return BRAND.navy;
  return color;
}

/** Hex colour with an alpha suffix, e.g. `withAlpha("#1B2A4A", 0.1)`. */
export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
