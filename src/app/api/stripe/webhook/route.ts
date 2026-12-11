import { NextResponse } from "next/server";
import { db } from "@/prisma/db";

/**
 * Stripe webhook. Verifies the signature with Web Crypto, then confirms or
 * cancels the booking. Set STRIPE_WEBHOOK_SECRET to the endpoint secret.
 */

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
  const valid = await verifySignature(
    payload,
    req.headers.get("stripe-signature"),
    secret
  );
  if (!valid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: {
    type?: string;
    data?: { object?: { id?: string; metadata?: { bookingId?: string } } };
  };
  try {
    event = JSON.parse(payload);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const session = event.data?.object;
  const bookingId = session?.metadata?.bookingId;
  if (!bookingId) {
    return NextResponse.json({ received: true, handled: false });
  }

  const booking = await db.orm.public.Booking.where({ id: bookingId }).first();
  if (!booking) {
    return NextResponse.json({ received: true, handled: false });
  }

  if (event.type === "checkout.session.completed") {
    await db.orm.public.Booking.where({ id: booking.id }).update({
      status: "confirmed",
      stripeSessionId: session?.id ?? booking.stripeSessionId,
    });
  }

  if (event.type === "checkout.session.expired") {
    await db.orm.public.Booking.where({ id: booking.id }).update({
      status: "cancelled",
    });
  }

  return NextResponse.json({ received: true, handled: true });
}
