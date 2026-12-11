"use server";

import { redirect } from "next/navigation";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { sendSms } from "@/lib/sms";
import { dispatchWebhookEvent } from "@/lib/webhooks";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export async function submitReviewAction(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const rating = Number(formData.get("rating"));
  const message = String(formData.get("message") ?? "").trim() || null;
  const rawEmail = String(formData.get("email") ?? "").toLowerCase().trim();
  const email = EMAIL_RE.test(rawEmail) ? rawEmail : null;

  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    redirect(`/w/${slug}/review?error=rating`);
  }

  const property = await db.orm.public.Property.where({ slug }).first();
  if (!property || !property.isActive) redirect(`/w/${slug}/review?error=closed`);

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();
  if (!wifiPage) redirect(`/w/${slug}/review?error=closed`);

  // Happy guests go to the public review page. Nothing is stored.
  if (rating >= 4) {
    if (wifiPage.reviewUrl) redirect(wifiPage.reviewUrl);
    redirect(`/w/${slug}/review?thanks=public&rating=${rating}`);
  }

  // Unhappy guests get a private channel, and the host gets a heads-up.
  await db.orm.public.ReviewFeedback.create({
    organizationId: property.organizationId,
    propertyId: property.id,
    guestId: null,
    rating: Math.round(rating),
    message,
    email,
  });

  const member = await db.orm.public.Member.where({
    organizationId: property.organizationId,
  })
    .orderBy((m) => m.createdAt.asc())
    .first();
  const host = member
    ? await db.orm.public.User.where({ id: member.userId }).first()
    : null;

  if (host?.email) {
    await sendEmail({
      to: host.email,
      subject: `Private feedback (${rating}/5) for ${property.name}`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#111">
          <h2>A guest left private feedback</h2>
          <p><strong>${rating} of 5 stars</strong> for ${property.name}.</p>
          ${message ? `<p style="background:#f4f4f5;padding:12px;border-radius:8px;white-space:pre-line">${message}</p>` : "<p>The guest did not write a message.</p>"}
          <p>Guest email: ${email ?? "not given"}</p>
          <p>Reply to fix the issue before the guest books again.</p>
        </div>`,
      organizationId: property.organizationId,
      sourceModule: "review-shield",
    });
  }

  const org = await db.orm.public.Organization.where({
    id: property.organizationId,
  }).first();

  if (org?.notifyPhone) {
    await sendSms({
      to: org.notifyPhone,
      body: `Review Shield (${rating}/5) at ${property.name}: ${(message ?? "No comment").slice(0, 180)}`,
      organizationId: property.organizationId,
      sourceModule: "review-shield",
    });
  }

  await dispatchWebhookEvent(property.organizationId, "review.private_feedback", {
    propertyId: property.id,
    propertyName: property.name,
    rating: Math.round(rating),
    message,
    email,
  });

  redirect(`/w/${slug}/review?thanks=private`);
}
