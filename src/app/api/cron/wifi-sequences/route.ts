import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { appUrl } from "@/modules/wifi-capture/repeat-stay";
import {
  ensureUnsubscribeToken,
  unsubscribeUrl,
} from "@/lib/guest-token";

// Called by Vercel Cron or any cron-compatible runner on a daily schedule.
// Vercel cron config lives in vercel.json.

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not set" },
      { status: 503 }
    );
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
    const wifiPage = await db.orm.public.WifiPage.where({
      id: seq.wifiPageId,
    }).first();
    const guest = await db.orm.public.Guest.where({
      id: seq.guestId,
    }).first();
    const property = wifiPage
      ? await db.orm.public.Property.where({
          id: wifiPage.propertyId,
        }).first()
      : null;

    // Opted-out guests, paused properties and missing addresses are skipped,
    // not sent and not retried.
    if (
      !wifiPage ||
      !guest ||
      !property ||
      !guest.email ||
      guest.optOutAt ||
      !property.isActive
    ) {
      await db.orm.public.WifiSequence.where({ id: seq.id }).update({
        status: "skipped",
      });
      skipped++;
      continue;
    }

    const token = await ensureUnsubscribeToken(guest.id);
    const optOutUrl = token ? unsubscribeUrl(token) : `${appUrl()}/u/none`;

    const email = buildSequenceEmail(seq.step, {
      guestName: guest.firstName ?? "Guest",
      propertyName: property.name,
      rebookingMode: wifiPage.rebookingMode,
      rebookingUrl: wifiPage.rebookingUrl ?? null,
      rebookingLabel: wifiPage.rebookingLabel,
      brandColor: wifiPage.brandColor,
      inquiryUrl: `${appUrl()}/w/${property.slug}/repeat-stay`,
      guideUrl: `${appUrl()}/w/${property.slug}/guide`,
      optOutUrl,
    });

    const result = await sendEmail({
      to: guest.email,
      subject: email.subject,
      html: email.html,
      organizationId: property.organizationId,
      guestId: guest.id,
      sourceModule: "wifi-capture",
      replyTo: process.env.RESEND_REPLY_TO,
    });

    await db.orm.public.WifiSequence.where({ id: seq.id }).update({
      status: result.success ? "sent" : "failed",
      sentAt: result.success ? new Date() : null,
    });

    if (result.success) {
      sent++;
    } else {
      failed++;
    }
  }

  return NextResponse.json({ processed: due.length, sent, failed, skipped });
}

function footer(optOutUrl: string, propertyName: string) {
  return `<p style="color:#888;font-size:12px;margin-top:32px">
    You get this email because you connected to Wi-Fi at ${propertyName}.
    <a href="${optOutUrl}" style="color:#888">Unsubscribe</a>.
  </p>`;
}

function buildSequenceEmail(
  step: string,
  ctx: {
    guestName: string;
    propertyName: string;
    rebookingMode: string;
    rebookingUrl: string | null;
    rebookingLabel: string;
    brandColor: string;
    inquiryUrl: string;
    guideUrl: string;
    optOutUrl: string;
  }
) {
  if (step === "thank_you") {
    return {
      subject: `Thanks for staying at ${ctx.propertyName}! 🏡`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#111">
          <h2 style="color:${ctx.brandColor}">Thanks for your stay, ${ctx.guestName}!</h2>
          <p>It was a pleasure hosting you at <strong>${ctx.propertyName}</strong>. We hope everything was 5-star.</p>
          <p>If anything could have been better, just reply to this email — your feedback helps us improve.</p>
          <p><a href="${ctx.guideUrl}" style="color:${ctx.brandColor}">Open the local guide</a> for places we love nearby.</p>
          ${footer(ctx.optOutUrl, ctx.propertyName)}
        </div>`,
    };
  }

  if (step === "review_request") {
    return {
      subject: `A quick favor after your stay at ${ctx.propertyName}`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#111">
          <h2 style="color:${ctx.brandColor}">One minute for a review, ${ctx.guestName}?</h2>
          <p>Reviews help other families find <strong>${ctx.propertyName}</strong>. If you had a good stay, a short review means a lot.</p>
          <p>Reply to this email if anything was not right. We fix problems fast.</p>
          <p style="margin:24px 0">
            <a href="${ctx.rebookingMode === "direct_link" && ctx.rebookingUrl ? ctx.rebookingUrl : ctx.inquiryUrl}" style="display:inline-block;background:${ctx.brandColor};color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Plan your next stay</a>
          </p>
          ${footer(ctx.optOutUrl, ctx.propertyName)}
        </div>`,
    };
  }

  // Never leave a dead-end CTA: always point to a page that takes dates.
  const bookingCta =
    ctx.rebookingMode === "direct_link" && ctx.rebookingUrl
      ? `<a href="${ctx.rebookingUrl}" style="display:inline-block;background:${ctx.brandColor};color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">${ctx.rebookingLabel}</a>`
      : `<a href="${ctx.inquiryUrl}" style="display:inline-block;background:${ctx.brandColor};color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">${ctx.rebookingLabel}</a>
         <p style="font-size:14px;color:#555">Pick your dates on our return-guest page. We reply with a payment link — no booking fees.</p>`;

  const isFirstRebook = step === "rebook_1";
  return {
    subject: isFirstRebook
      ? `Your favorite getaway is waiting, ${ctx.guestName} 🌴`
      : `Last chance: return-guest rates at ${ctx.propertyName}`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#111">
        <h2 style="color:${ctx.brandColor}">${isFirstRebook ? "Ready for a return trip?" : "One more reminder 🏡"}</h2>
        <p>Hi ${ctx.guestName}, it's been a while since you stayed at <strong>${ctx.propertyName}</strong>.</p>
        <p>${isFirstRebook ? "Planning your next getaway? Past guests get access to our best rates." : "Spots are filling up — book now to lock in your preferred dates."}</p>
        <div style="margin:24px 0">${bookingCta}</div>
        ${footer(ctx.optOutUrl, ctx.propertyName)}
      </div>`,
  };
}
