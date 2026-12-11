"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { db } from "@/prisma/db";
import { WEBHOOK_EVENTS } from "@/lib/webhooks";

export async function createWebhookAction(formData: FormData) {
  const { org } = await requireOwner();
  const url = String(formData.get("url") ?? "").trim();
  const selectedEvents = formData
    .getAll("events")
    .map(String)
    .filter((e) => (WEBHOOK_EVENTS as readonly string[]).includes(e));

  if (!url.startsWith("https://") && !url.startsWith("http://")) return;

  const secret = `whsec_${crypto.randomUUID().replace(/-/g, "")}`;

  await db.orm.public.WebhookEndpoint.create({
    organizationId: org.id,
    url,
    secret,
    events: selectedEvents.length > 0 ? selectedEvents : [...WEBHOOK_EVENTS],
    isActive: true,
  });

  revalidatePath("/webhooks");
}

export async function deleteWebhookAction(formData: FormData) {
  const { org } = await requireOwner();
  const endpointId = String(formData.get("endpointId") ?? "");

  const ep = await db.orm.public.WebhookEndpoint.where({
    id: endpointId,
    organizationId: org.id,
  }).first();
  if (!ep) return;

  await db.orm.public.WebhookEndpoint.where({ id: ep.id }).delete();
  revalidatePath("/webhooks");
}
