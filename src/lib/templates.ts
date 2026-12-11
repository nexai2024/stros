/**
 * Email merge-tag template renderer for customizable guest sequences.
 */

export interface TemplateContext {
  firstName?: string | null;
  propertyName: string;
  discountPercent?: number;
  rebookingLink?: string;
  reviewLink?: string;
  guideLink?: string;
  checkInTime?: string;
  checkOutTime?: string;
  doorCode?: string | null;
}

export function renderTemplate(template: string, ctx: TemplateContext): string {
  const map: Record<string, string> = {
    firstName: ctx.firstName?.trim() || "there",
    propertyName: ctx.propertyName,
    discountPercent: String(ctx.discountPercent ?? 10),
    rebookingLink: ctx.rebookingLink ?? "",
    reviewLink: ctx.reviewLink ?? "",
    guideLink: ctx.guideLink ?? "",
    checkInTime: ctx.checkInTime ?? "15:00",
    checkOutTime: ctx.checkOutTime ?? "11:00",
    doorCode: ctx.doorCode ?? "",
  };

  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => map[key] ?? "");
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function plainTextToHtml(text: string): string {
  return escapeHtml(text)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.6">${p.replace(/\n/g, "<br/>")}</p>`)
    .join("");
}
