import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { appUrl } from "@/modules/wifi-capture/repeat-stay";
import { ensureUnsubscribeToken, unsubscribeUrl } from "@/lib/guest-token";
import { plainTextToHtml, renderTemplate } from "@/lib/templates";
import { guestBrandColor } from "@/lib/brand";
import { emailFooter, emailHeader } from "@/lib/email-brand";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const due = await db.orm.public.WifiSequence.where({ status: "pending" })
    .where((s) => s.scheduledAt.lte(new Date()))
    .limit(100)
    .all();

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const seq of due) {
    const wifiPage = await db.orm.public.WifiPage.where({ id: seq.wifiPageId }).first();
    const guest = await db.orm.public.Guest.where({ id: seq.guestId }).first();
    const property = wifiPage
      ? await db.orm.public.Property.where({ id: wifiPage.propertyId }).first()
      : null;

    if (!wifiPage || !guest || !property || !guest.email || guest.optOutAt || !property.isActive) {
      await db.orm.public.WifiSequence.where({ id: seq.id }).update({ status: "skipped" });
      skipped++;
      continue;
    }

    const brandColor = guestBrandColor(wifiPage.brandColor);
    const token = await ensureUnsubscribeToken(guest.id);
    const optOutUrl = token ? unsubscribeUrl(token) : `${appUrl()}/u/none`;
    const inquiryUrl = `${appUrl()}/w/${property.slug}/repeat-stay`;
    const guideUrl = `${appUrl()}/w/${property.slug}/guide`;
    const reviewUrl = `${appUrl()}/w/${property.slug}/review`;
    const rebookLink =
      wifiPage.rebookingMode === "direct_link" && wifiPage.rebookingUrl
        ? wifiPage.rebookingUrl
        : inquiryUrl;

    const templateCtx = {
      firstName: guest.firstName,
      propertyName: property.name,
      discountPercent: wifiPage.discountPercent,
      rebookingLink: rebookLink,
      reviewLink: reviewUrl,
      guideLink: guideUrl,
      checkInTime: property.checkInTime,
      checkOutTime: property.checkOutTime,
    };

    const custom = getCustomTemplate(seq.step, wifiPage);
    const email =
      custom.subject && custom.body
        ? {
            subject: renderTemplate(custom.subject, templateCtx),
            html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
              ${plainTextToHtml(renderTemplate(custom.body, templateCtx))}
              <p style="margin:24px 0"><a href="${rebookLink}" style="display:inline-block;background:${brandColor};color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">${wifiPage.rebookingLabel}</a></p>
              ${footer(optOutUrl, property.name)}
            </div>`,
          }
        : buildDefaultEmail(seq.step, {
            guestName: guest.firstName ?? "Guest",
            propertyName: property.name,
            rebookLink,
            rebookingLabel: wifiPage.rebookingLabel,
            brandColor,
            reviewUrl,
            guideUrl,
            discountPercent: wifiPage.discountPercent,
            optOutUrl,
          });

    // Same mark guests saw on the guest page, then the small print.
    const baseUrl = appUrl();
    const brandedHtml = `<div style="max-width:520px;margin:0 auto">${emailHeader(baseUrl)}${email.html}${emailFooter(baseUrl)}</div>`;

    const result = await sendEmail({
      to: guest.email,
      subject: email.subject,
      html: brandedHtml,
      organizationId: property.organizationId,
      guestId: guest.id,
      sourceModule: "wifi-capture",
      replyTo: process.env.RESEND_REPLY_TO,
    });

    await db.orm.public.WifiSequence.where({ id: seq.id }).update({
      status: result.success ? "sent" : "failed",
      sentAt: result.success ? new Date() : null,
    });

    if (result.success) sent++;
    else failed++;
  }

  return NextResponse.json({ processed: due.length, sent, failed, skipped });
}

function getCustomTemplate(
  step: string,
  page: {
    seqThankYouSubject: string | null;
    seqThankYouBody: string | null;
    seqReviewSubject: string | null;
    seqReviewBody: string | null;
    seqRebook1Subject: string | null;
    seqRebook1Body: string | null;
    seqRebook2Subject: string | null;
    seqRebook2Body: string | null;
  }
) {
  switch (step) {
    case "thank_you":
      return { subject: page.seqThankYouSubject, body: page.seqThankYouBody };
    case "review_request":
      return { subject: page.seqReviewSubject, body: page.seqReviewBody };
    case "rebook_1":
      return { subject: page.seqRebook1Subject, body: page.seqRebook1Body };
    case "rebook_2":
      return { subject: page.seqRebook2Subject, body: page.seqRebook2Body };
    default:
      return { subject: null, body: null };
  }
}

function footer(optOutUrl: string, propertyName: string) {
  return `<p style="color:#64748b;font-size:12px;margin-top:32px">
    You received this email because you connected to Wi-Fi at ${propertyName}.
    <a href="${optOutUrl}" style="color:#64748b">Unsubscribe</a>.
  </p>`;
}

function buildDefaultEmail(
  step: string,
  ctx: {
    guestName: string;
    propertyName: string;
    rebookLink: string;
    rebookingLabel: string;
    brandColor: string;
    reviewUrl: string;
    guideUrl: string;
    discountPercent: number;
    optOutUrl: string;
  }
) {
  if (step === "review_request") {
    return {
      subject: `How was your stay at ${ctx.propertyName}?`,
      html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
        <h2>Thanks for staying with us, ${ctx.guestName}!</h2>
        <p>We would love to hear how your trip went at ${ctx.propertyName}.</p>
        <p style="margin:24px 0"><a href="${ctx.reviewUrl}" style="display:inline-block;background:${ctx.brandColor};color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">Leave a quick review</a></p>
        ${footer(ctx.optOutUrl, ctx.propertyName)}
      </div>`,
    };
  }

  if (step === "rebook_1" || step === "rebook_2") {
    return {
      subject: `Come back to ${ctx.propertyName} & save ${ctx.discountPercent}%`,
      html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
        <h2>Ready for another trip to ${ctx.propertyName}, ${ctx.guestName}?</h2>
        <p>As a past guest, book directly with us to skip platform service fees and save ${ctx.discountPercent}%.</p>
        <p style="margin:24px 0"><a href="${ctx.rebookLink}" style="display:inline-block;background:${ctx.brandColor};color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">${ctx.rebookingLabel}</a></p>
        ${footer(ctx.optOutUrl, ctx.propertyName)}
      </div>`,
    };
  }

  return {
    subject: `Thank you for staying at ${ctx.propertyName}!`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
      <h2>Safe travels home, ${ctx.guestName}!</h2>
      <p>Thank you for staying at ${ctx.propertyName}. Next time you plan a trip, book direct to skip the platform fees.</p>
      <p style="margin:24px 0"><a href="${ctx.rebookLink}" style="display:inline-block;background:${ctx.brandColor};color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">${ctx.rebookingLabel}</a></p>
      ${footer(ctx.optOutUrl, ctx.propertyName)}
    </div>`,
  };
}
