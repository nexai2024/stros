/**
 * Stripe Checkout for booking deposits.
 *
 * No SDK: two REST calls cover this flow and keep the Worker bundle small.
 * The key lives in STRIPE_SECRET_KEY. Without it, bookings still save and the
 * host sends the deposit link by hand.
 */

const STRIPE_API = "https://api.stripe.com/v1";

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export interface DepositSessionInput {
  bookingId: string;
  /** Amount in cents. */
  amount: number;
  productName: string;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
}

export async function createDepositSession(
  input: DepositSessionInput
): Promise<{ id: string; url: string }> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");

  const body = new URLSearchParams();
  body.set("mode", "payment");
  body.set("success_url", input.successUrl);
  body.set("cancel_url", input.cancelUrl);
  body.set("customer_email", input.customerEmail);
  body.set("metadata[bookingId]", input.bookingId);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", "usd");
  body.set("line_items[0][price_data][unit_amount]", String(input.amount));
  body.set("line_items[0][price_data][product_data][name]", input.productName);

  const res = await fetch(`${STRIPE_API}/checkout/sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const json = (await res.json()) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };

  if (!res.ok || !json.id || !json.url) {
    throw new Error(json.error?.message ?? `Stripe error ${res.status}`);
  }

  return { id: json.id, url: json.url };
}
