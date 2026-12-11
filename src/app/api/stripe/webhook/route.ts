import { NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { provisionDoorCode } from "@/lib/smart-lock";
import { dispatchWebhookEvent } from "@/lib/webhooks";

const TOLERANCE_SECONDS = 300;

async function hmacHex(secret: string, payload: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload)
  );
  return [...new Uint8Array(signature)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifySignature(
  payload: string,
  header: string | null,
  secret: string
): Promise<boolean> {
  if (!header) return false;
  let timestamp = "";
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [key, value] = part.split("=");
    if (key === "t") timestamp = value;
    if (key === "v1" && value) signatures.push(value);
  }
  if (!timestamp || signatures.length === 0) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) return false;
  const expected = await hmacHex(secret, `${timestamp}.${payload}`);
  return signatures.some((sig) => timingSafeEqual(expected, sig));
}

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET is not set" },
      { status: 400 }
    );
  }

  const payload = await req.text();
  const valid = await verifySignature(payload, req.headers.get("stripe-signature"), secret);
  if (!valid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: {
    type?: string;
    data?: {
      object?: {
        id?: string;
        customer?: string;
        subscription?: string;
        payment_intent?: string;
        status?: string;
        metadata?: {
          bookingId?: string;
          paymentType?: string;
          upsellOrderId?: string;
          organizationId?: string;
          plan?: string;
        };
      };
    };
  };
  try {
    event = JSON.parse(payload);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const obj = event.data?.object;
  const meta = obj?.metadata;

  // 1. Organization subscription lifecycle
  if (
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const orgId = meta?.organizationId;
    if (orgId) {
      await db.orm.public.Organization.where({ id: orgId }).update({
        subscriptionStatus:
          event.type === "customer.subscription.deleted"
            ? "canceled"
            : obj?.status ?? "active",
        plan:
          event.type === "customer.subscription.deleted"
            ? "free"
            : meta?.plan ?? "starter",
      });
    }
    return NextResponse.json({ received: true, handled: true });
  }

  if (event.type === "checkout.session.completed") {
    // Subscription checkout completed
    if (meta?.organizationId && meta?.plan) {
      await db.orm.public.Organization.where({ id: meta.organizationId }).update({
        plan: meta.plan,
        stripeCustomerId: obj?.customer ?? null,
        stripeSubscriptionId: obj?.subscription ?? null,
        subscriptionStatus: "active",
      });
      return NextResponse.json({ received: true, handled: true });
    }

    // Upsell order paid
    if (meta?.upsellOrderId) {
      const order = await db.orm.public.UpsellOrder.where({
        id: meta.upsellOrderId,
      }).first();
      if (order) {
        await db.orm.public.UpsellOrder.where({ id: order.id }).update({
          status: "paid",
          stripeSessionId: obj?.id ?? order.stripeSessionId,
        });
        await dispatchWebhookEvent(order.organizationId, "upsell.paid", {
          upsellOrderId: order.id,
          propertyId: order.propertyId,
          guestEmail: order.guestEmail,
          amount: order.amount,
        });
      }
      return NextResponse.json({ received: true, handled: true });
    }

    // Booking deposit, remaining balance, or security deposit hold
    if (meta?.bookingId) {
      const booking = await db.orm.public.Booking.where({
        id: meta.bookingId,
      }).first();
      if (!booking) return NextResponse.json({ received: true, handled: false });

      if (meta.paymentType === "balance") {
        await db.orm.public.Booking.where({ id: booking.id }).update({
          balancePaidAt: new Date(),
          balanceStripeSessionId: obj?.id ?? booking.balanceStripeSessionId,
        });
      } else if (meta.paymentType === "security_deposit") {
        await db.orm.public.Booking.where({ id: booking.id }).update({
          securityDepositStatus: "authorized",
          securityDepositIntentId: obj?.payment_intent ?? null,
        });
      } else {
        const property = await db.orm.public.Property.where({
          id: booking.propertyId,
        }).first();

        const { code } = await provisionDoorCode({
          provider: property?.smartLockProvider,
          deviceId: property?.smartLockDeviceId,
          guestName: booking.name,
          startsAt: booking.checkIn,
          endsAt: booking.checkOut,
        });

        await db.orm.public.Booking.where({ id: booking.id }).update({
          status: "confirmed",
          stripeSessionId: obj?.id ?? booking.stripeSessionId,
          doorCode: booking.doorCode ?? code,
        });

        await dispatchWebhookEvent(booking.organizationId, "booking.confirmed", {
          bookingId: booking.id,
          propertyId: booking.propertyId,
          guestName: booking.name,
          guestEmail: booking.email,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          totalAmount: booking.totalAmount,
          doorCode: booking.doorCode ?? code,
        });
      }
      return NextResponse.json({ received: true, handled: true });
    }
  }

  if (event.type === "checkout.session.expired" && meta?.bookingId) {
    const booking = await db.orm.public.Booking.where({ id: meta.bookingId }).first();
    if (booking && booking.status === "pending_deposit") {
      await db.orm.public.Booking.where({ id: booking.id }).update({
        status: "cancelled",
      });
    }
  }

  return NextResponse.json({ received: true, handled: true });
}
