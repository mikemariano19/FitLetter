// One-time PayMongo setup: creates the Pro monthly and yearly plans and the webhook,
// then prints the env lines to paste into .env.local (and your host's env settings).
// Run: npm run paymongo:setup -w backend   (reads backend/.env.local)
const key = process.env.PAYMONGO_SECRET_KEY;
const appUrl = process.env.APP_URL;
if (!key) throw new Error("Set PAYMONGO_SECRET_KEY in backend/.env.local first.");
if (!appUrl?.startsWith("https://")) throw new Error("APP_URL must be your public https:// backend URL (PayMongo rejects http and IP addresses).");

const auth = "Basic " + Buffer.from(key + ":").toString("base64");
async function post(path, attributes) {
  const res = await fetch("https://api.paymongo.com" + path, {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ data: { attributes } }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`${path} failed: ${JSON.stringify(body)}`);
  return body.data;
}

// SRD 5.1 prices, in centavos.
const monthly = await post("/v1/subscriptions/plans", {
  name: "LetterFit Pro, monthly",
  description: "Unlimited job checks and cover letters, all tones, 5 resumes, unlimited tracker.",
  amount: 19900,
  currency: "PHP",
  interval: "monthly",
  interval_count: 1,
});
const yearly = await post("/v1/subscriptions/plans", {
  name: "LetterFit Pro, yearly",
  description: "Unlimited job checks and cover letters, all tones, 5 resumes, unlimited tracker.",
  amount: 159000,
  currency: "PHP",
  interval: "yearly",
  interval_count: 1,
});
const hook = await post("/v1/webhooks", {
  url: `${appUrl.replace(/\/$/, "")}/api/webhooks/paymongo`,
  events: [
    "checkout_session.payment.paid",
    "subscription.activated",
    "subscription.updated",
    "subscription.past_due",
    "subscription.unpaid",
    "subscription.invoice.paid",
    "subscription.invoice.payment_failed",
  ],
});

console.log(`\nAdd these to backend/.env.local and your host's environment:\n
PAYMONGO_PLAN_PRO_MONTHLY=${monthly.id}
PAYMONGO_PLAN_PRO_YEARLY=${yearly.id}
PAYMONGO_WEBHOOK_SECRET=${hook.attributes.secret_key}
`);
