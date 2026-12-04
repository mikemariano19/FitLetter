import { collections } from "@/lib/db";
import { longDate } from "@/lib/email";
import { esc, htmlPage } from "@/lib/pages";
import { getPaymentIntent } from "@/lib/paymongo";

const back = `<p>Go back to the LetterFit side panel in Chrome. It updates on its own. You can close this tab.</p>`;

/**
 * Section 5.4 step 4: where PayMongo sends the user after paying. It only reads
 * the plan; the plan itself changes from the verified webhook (BR-2). While the
 * webhook is on its way, the page refreshes itself for about a minute.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("c") ?? "";
  const tries = Number(url.searchParams.get("n") ?? 0);
  const { checkouts, users } = await collections();
  const checkout = token ? await checkouts.findOne({ token }) : null;
  if (!checkout) return htmlPage({ title: "Link not valid", status: 404, body: `<h1>This link isn't valid</h1>${back}` });

  if (url.searchParams.has("cancelled")) {
    return htmlPage({ title: "Payment cancelled", body: `<h1>Payment cancelled</h1><p>Nothing was charged.</p>${back}` });
  }

  const user = await users.findOne({ _id: checkout.userId });
  const active =
    checkout.status === "paid" &&
    user &&
    (checkout.kind === "pass" ? user.plan === "pass" : user.subscriptionId === checkout.subscriptionId && user.planStatus === "active");

  if (active) {
    const until = user.planExpiresAt ? longDate(user.planExpiresAt) : null;
    const title = checkout.kind === "pass" ? "Your Job Hunt Pass is on" : checkout.kind === "invoice" ? "Thanks, you're all paid up" : "You're Pro";
    const detail =
      checkout.kind === "pass"
        ? `It runs until ${until}. No monthly limits until then.`
        : `No more monthly limits.${until ? ` Your plan renews on ${until}.` : ""} We've emailed your receipt.`;
    return htmlPage({ title, body: `<h1>${title}</h1><p>${esc(detail)}</p>${back}` });
  }

  // Card or Maya payment that came back from authorization without succeeding.
  if (checkout.kind !== "pass" && checkout.paymentIntentId) {
    const { data } = await getPaymentIntent(checkout.paymentIntentId).catch(() => ({ data: null }));
    if (data?.attributes.status === "awaiting_payment_method" && data.attributes.last_payment_error) {
      return htmlPage({
        title: "Payment didn't go through",
        body: `<h1>Your payment didn't go through</h1><p>${esc(
          data.attributes.last_payment_error.failed_message ?? "Your bank or Maya declined it.",
        )} Nothing was charged.</p><a class="btn" href="/billing/pay/${encodeURIComponent(token)}">Try again</a>`,
      });
    }
  }

  if (tries >= 20) {
    return htmlPage({
      title: "Still confirming",
      body: `<h1>We're still confirming your payment</h1><p>This can take a few minutes. We'll email your receipt as soon as it's confirmed, and LetterFit updates on its own.</p>${back}`,
    });
  }
  const next = `/billing/done?c=${encodeURIComponent(token)}&n=${tries + 1}`;
  return htmlPage({
    title: "Confirming your payment",
    head: `<meta http-equiv="refresh" content="3;url=${esc(next)}">`,
    body: `<h1>Confirming your payment…</h1><p role="status">This takes a few seconds. Please keep this tab open.</p>`,
  });
}
