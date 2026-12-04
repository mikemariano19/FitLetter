import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/**
 * Minimal PayMongo client (raw fetch, JSON:API bodies, HTTP Basic with the
 * secret key). Shapes follow docs.paymongo.com as read on 2026-12-05.
 */
const API = "https://api.paymongo.com";

export class PaymongoError extends Error {
  constructor(
    public status: number,
    public detail: unknown,
  ) {
    super(`PayMongo ${status}`);
  }
}

async function call<T>(method: "GET" | "POST", path: string, attributes?: Record<string, unknown>, idempotencyKey?: string): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Basic ${Buffer.from(`${env.paymongoSecretKey}:`).toString("base64")}`,
    Accept: "application/json",
  };
  if (attributes) headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: attributes ? JSON.stringify({ data: { attributes } }) : undefined,
  });
  const body = (await res.json().catch(() => null)) as T | null;
  if (!res.ok || !body) throw new PaymongoError(res.status, body);
  return body;
}

type Resource<A> = { data: { id: string; type: string; attributes: A } };

// ── Hosted checkout (Job Hunt Pass) ─────────────────────────────────────────
// docs: /docs/payment-channels-hosted-checkout ("We recommend /v2 for new integrations").

export function createCheckoutSession(input: {
  name: string;
  amount: number;
  referenceNumber: string;
  metadata: Record<string, string>;
  successUrl: string;
  cancelUrl: string;
  email: string;
  customerName: string | null;
}) {
  return call<Resource<{ checkout_url: string }>>(
    "POST",
    "/v2/checkout_sessions",
    {
      line_items: [{ name: input.name, amount: input.amount, currency: "PHP", quantity: 1 }],
      // SRD 5.2: GCash, Maya, QR Ph and cards.
      payment_method_types: ["gcash", "paymaya", "qrph", "card"],
      description: input.name,
      reference_number: input.referenceNumber,
      metadata: input.metadata,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      send_email_receipt: true,
      show_line_items: true,
      billing: { email: input.email, ...(input.customerName ? { name: input.customerName } : {}) },
    },
    input.referenceNumber,
  );
}

// ── Subscriptions (Pro monthly and yearly) ──────────────────────────────────
// docs: /docs/payment-acceptance-subscriptions, /reference/create-a-customer, /reference/create-a-subscription.

export function createCustomer(input: { firstName: string; lastName: string; email: string }, idempotencyKey: string) {
  return call<Resource<Record<string, unknown>>>(
    "POST",
    "/v1/customers",
    { first_name: input.firstName, last_name: input.lastName, email: input.email, default_device: "email" },
    idempotencyKey,
  );
}

export type SubscriptionStatus = "incomplete" | "incomplete_cancelled" | "active" | "past_due" | "unpaid" | "cancelled";

export interface SubscriptionAttributes {
  status: SubscriptionStatus;
  customer_id: string;
  /** YYYY-MM-DD */
  next_billing_schedule?: string | null;
  cancelled_at?: number | null;
  plan?: { id: string; amount: number } | null;
  plan_id?: string | null;
  latest_invoice?: {
    id: string;
    amount: number;
    status: "draft" | "open" | "paid" | "void";
    payment_intent?: { id: string; status: string } | null;
  } | null;
}

export function createSubscription(customerId: string, planId: string, idempotencyKey: string) {
  return call<Resource<SubscriptionAttributes>>("POST", "/v1/subscriptions", { customer_id: customerId, plan_id: planId }, idempotencyKey);
}

export function getSubscription(id: string) {
  return call<Resource<SubscriptionAttributes>>("GET", `/v1/subscriptions/${encodeURIComponent(id)}`);
}

/**
 * The API reference documents POST /v1/subscriptions/{id}/cancel with a required
 * reason; the guide shows DELETE and says it takes effect immediately. We use the
 * reference form. Confirm in test mode before launch.
 */
export function cancelSubscription(id: string, reason: "too_expensive" | "missing_features" | "switched_service" | "unused" | "other") {
  return call<Resource<SubscriptionAttributes>>("POST", `/v1/subscriptions/${encodeURIComponent(id)}/cancel`, {
    cancellation_reason: reason,
  });
}

export interface PaymentIntentAttributes {
  amount: number;
  currency: string;
  status: "awaiting_payment_method" | "awaiting_next_action" | "processing" | "succeeded" | "cancelled";
  client_key: string;
  last_payment_error?: { failed_message?: string } | null;
}

export function getPaymentIntent(id: string) {
  return call<Resource<PaymentIntentAttributes>>("GET", `/v1/payment_intents/${encodeURIComponent(id)}`);
}

/** "2027-01-05" from next_billing_schedule → that day's start in Manila. */
export function billingDate(day: string | null | undefined): Date | null {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  return new Date(`${day}T00:00:00+08:00`);
}

// ── Webhooks ────────────────────────────────────────────────────────────────

function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

/**
 * Verifies the Paymongo-Signature header against the raw body (SEC-5).
 *
 * The current docs (developer-tools-best-practices) show the header as a bare
 * hex HMAC-SHA256 of the raw body. Older integrations receive
 * "t=<unix>,te=<test sig>,li=<live sig>" signed over "<t>.<raw body>". Both are
 * accepted; the first real test event shows which one this account sends.
 */
export function verifyWebhookSignature(rawBody: string, header: string | null, secret = env.paymongoWebhookSecret, now = Date.now()): boolean {
  if (!header) return false;
  const value = header.trim();

  if (/^[a-f0-9]{64}$/i.test(value)) {
    return safeEqualHex(createHmac("sha256", secret).update(rawBody).digest("hex"), value);
  }

  const parts = Object.fromEntries(
    value.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  if (!Number.isFinite(t)) return false;
  // Reject replays older than 10 minutes.
  if (Math.abs(now / 1000 - t) > 600) return false;
  const expected = createHmac("sha256", secret).update(`${parts.t}.${rawBody}`).digest("hex");
  const given = env.paymongoLivemode ? parts.li : parts.te;
  return typeof given === "string" && safeEqualHex(expected, given);
}

/** Event envelope: data.attributes.type and data.attributes.data (events page). */
export interface WebhookEvent {
  data: {
    id: string;
    type: "event";
    attributes: {
      type: string;
      livemode: boolean;
      data: { id: string; type?: string; attributes: Record<string, unknown> };
    };
  };
}
