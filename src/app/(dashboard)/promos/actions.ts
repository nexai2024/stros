"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";

export async function createPromoCodeAction(formData: FormData) {
  const { org } = await requireManager();
  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
  const type = String(formData.get("type") ?? "percent") === "fixed" ? "fixed" : "percent";
  const rawVal = Number(formData.get("value") ?? 10);
  const maxUsesRaw = String(formData.get("maxUses") ?? "").trim();
  const expiresRaw = String(formData.get("expiresAt") ?? "").trim();

  if (!code || !Number.isFinite(rawVal) || rawVal <= 0) return;

  const value = type === "fixed" ? Math.round(rawVal * 100) : Math.min(100, Math.round(rawVal));
  const maxUses = maxUsesRaw ? Math.max(1, Math.round(Number(maxUsesRaw))) : null;
  const expiresAt = expiresRaw ? new Date(`${expiresRaw}T23:59:59Z`) : null;

  const exists = await db.orm.public.PromoCode.where({ code }).first();
  if (exists) return;

  await db.orm.public.PromoCode.create({
    organizationId: org.id,
    code,
    type,
    value,
    maxUses,
    expiresAt,
    isActive: true,
  });

  revalidatePath("/promos");
}

export async function togglePromoCodeAction(formData: FormData) {
  const { org } = await requireManager();
  const promoId = String(formData.get("promoId") ?? "");

  const promo = await db.orm.public.PromoCode.where({
    id: promoId,
    organizationId: org.id,
  }).first();
  if (!promo) return;

  await db.orm.public.PromoCode.where({ id: promo.id }).update({
    isActive: !promo.isActive,
  });

  revalidatePath("/promos");
}

export async function createUpsellAction(formData: FormData) {
  const { org } = await requireManager();
  const propertyId = String(formData.get("propertyId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const priceDollars = Number(formData.get("price") ?? 0);

  if (!propertyId || !title || !Number.isFinite(priceDollars) || priceDollars <= 0) return;

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) return;

  await db.orm.public.Upsell.create({
    organizationId: org.id,
    propertyId: property.id,
    title,
    description,
    price: Math.round(priceDollars * 100),
    isActive: true,
  });

  revalidatePath("/promos");
}

export async function deleteUpsellAction(formData: FormData) {
  const { org } = await requireManager();
  const upsellId = String(formData.get("upsellId") ?? "");

  const upsell = await db.orm.public.Upsell.where({
    id: upsellId,
    organizationId: org.id,
  }).first();
  if (!upsell) return;

  await db.orm.public.Upsell.where({ id: upsell.id }).delete();
  revalidatePath("/promos");
}
