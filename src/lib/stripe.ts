/**
 * Stripe REST helpers for:
 *  - Booking deposits & remaining balance collection
 *  - In-stay upsells
 *  - Refundable security deposit holds (manual capture + release)
 *  - Self-serve SaaS subscription checkout & customer portal
 */

const STRIPE_API = "https://api.stripe.com/v1";

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

async function stripePost<T>(path: string, body: URLSearchParams): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");

  const res = await fetch(`${STRIPE_API}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const json = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) {
    throw new Error(json.error?.message ?? `Stripe error ${res.status}`);
  }
  return json;
}

export interface DepositSessionInput {
  bookingId: string;
  amount: number; // cents
  productName: string;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
  paymentType?: "deposit" | "balance";
}

export async function createDepositSession(
  input: DepositSessionInput
): Promise<{ id: string; url: string }> {
  const body = new URLSearchParams();
  body.set("mode", "payment");
  body.set("success_url", input.successUrl);
  body.set("cancel_url", input.cancelUrl);
  body.set("customer_email", input.customerEmail);
  body.set("metadata[bookingId]", input.bookingId);
  body.set("metadata[paymentType]", input.paymentType ?? "deposit");
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", "usd");
  body.set("line_items[0][price_data][unit_amount]", String(input.amount));
  body.set("line_items[0][price_data][product_data][name]", input.productName);

  const json = await stripePost<{ id?: string; url?: string }>(
    "/checkout/sessions",
    body
  );
  if (!json.id || !json.url) throw new Error("Stripe did not return a session URL");
  return { id: json.id, url: json.url };
}

export async function createUpsellSession(input: {
  upsellOrderId: string;
  amount: number;
  productName: string;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ id: string; url: string }> {
  const body = new URLSearchParams();
  body.set("mode", "payment");
  body.set("success_url", input.successUrl);
  body.set("cancel_url", input.cancelUrl);
  body.set("customer_email", input.customerEmail);
  body.set("metadata[upsellOrderId]", input.upsellOrderId);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", "usd");
  body.set("line_items[0][price_data][unit_amount]", String(input.amount));
  body.set("line_items[0][price_data][product_data][name]", input.productName);

  const json = await stripePost<{ id?: string; url?: string }>(
    "/checkout/sessions",
    body
  );
  if (!json.id || !json.url) throw new Error("Stripe did not return a session URL");
  return { id: json.id, url: json.url };
}

export async function createSecurityDepositHoldSession(input: {
  bookingId: string;
  amount: number;
  productName: string;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ id: string; url: string }> {
  const body = new URLSearchParams();
  body.set("mode", "payment");
  body.set("payment_intent_data[capture_method]", "manual");
  body.set("payment_intent_data[metadata][bookingId]", input.bookingId);
  body.set("payment_intent_data[metadata][paymentType]", "security_deposit");
  body.set("metadata[bookingId]", input.bookingId);
  body.set("metadata[paymentType]", "security_deposit");
  body.set("success_url", input.successUrl);
  body.set("cancel_url", input.cancelUrl);
  body.set("customer_email", input.customerEmail);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", "usd");
  body.set("line_items[0][price_data][unit_amount]", String(input.amount));
  body.set("line_items[0][price_data][product_data][name]", input.productName);

  const json = await stripePost<{ id?: string; url?: string }>(
    "/checkout/sessions",
    body
  );
  if (!json.id || !json.url) throw new Error("Stripe did not return a session URL");
  return { id: json.id, url: json.url };
}

export async function releaseSecurityDeposit(paymentIntentId: string) {
  await stripePost(`/payment_intents/${encodeURIComponent(paymentIntentId)}/cancel`, new URLSearchParams());
}

export async function captureSecurityDeposit(paymentIntentId: string) {
  await stripePost(`/payment_intents/${encodeURIComponent(paymentIntentId)}/capture`, new URLSearchParams());
}

export async function createSubscriptionCheckout(input: {
  organizationId: string;
  customerEmail: string;
  propertyCount: number;
  plan: "starter" | "pro";
  successUrl: string;
  cancelUrl: string;
}): Promise<{ id: string; url: string }> {
  // Starter: $19/mo up to 3 properties + $9/mo per extra property. Pro: $49/mo.
  const baseCents = input.plan === "pro" ? 4900 : 1900;
  const extraProps = Math.max(0, input.propertyCount - 3);
  const monthlyCents =
    input.plan === "pro" ? baseCents : baseCents + extraProps * 900;

  const body = new URLSearchParams();
  body.set("mode", "subscription");
  body.set("success_url", input.successUrl);
  body.set("cancel_url", input.cancelUrl);
  body.set("customer_email", input.customerEmail);
  body.set("metadata[organizationId]", input.organizationId);
  body.set("metadata[plan]", input.plan);
  body.set("subscription_data[metadata][organizationId]", input.organizationId);
  body.set("subscription_data[metadata][plan]", input.plan);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", "usd");
  body.set("line_items[0][price_data][unit_amount]", String(monthlyCents));
  body.set("line_items[0][price_data][recurring][interval]", "month");
  body.set(
    "line_items[0][price_data][product_data][name]",
    input.plan === "pro"
      ? "Roomkey Pro Plan"
      : `Roomkey Starter (${Math.max(1, input.propertyCount)} properties)`
  );

  const json = await stripePost<{ id?: string; url?: string }>(
    "/checkout/sessions",
    body
  );
  if (!json.id || !json.url) throw new Error("Stripe did not return a checkout URL");
  return { id: json.id, url: json.url };
}

export async function createBillingPortalSession(input: {
  customerId: string;
  returnUrl: string;
}): Promise<{ url: string }> {
  const body = new URLSearchParams();
  body.set("customer", input.customerId);
  body.set("return_url", input.returnUrl);
  const json = await stripePost<{ url?: string }>(
    "/billing_portal/sessions",
    body
  );
  if (!json.url) throw new Error("Stripe did not return a portal URL");
  return { url: json.url };
}
