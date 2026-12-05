import { collections } from "@/lib/db";
import { env } from "@/lib/env";
import { htmlPage } from "@/lib/pages";
import { payPageBody } from "@/lib/pay-page";
import { getPaymentIntent } from "@/lib/paymongo";

/**
 * Pay page for Pro (subscription first invoice, or a past-due invoice).
 * PayMongo has no hosted page for subscriptions, so this page collects the
 * card or Maya choice and /pay.js sends it straight from the browser to
 * PayMongo with the public key. Card details never reach FitLetter (SEC-4).
 */
export async function GET(_request: Request, ctx: RouteContext<"/billing/pay/[token]">) {
  const { token } = await ctx.params;
  const { checkouts, users } = await collections();
  const checkout = await checkouts.findOne({ token, kind: { $in: ["subscription", "invoice"] } });
  const done = `${env.appUrl}/billing/done?c=${encodeURIComponent(token)}`;

  if (!checkout || !checkout.paymentIntentId) {
    return htmlPage({ title: "Link not valid", status: 404, body: `<h1>This payment link isn't valid</h1><p>Start again from the FitLetter side panel in Chrome.</p>` });
  }
  if (checkout.status === "paid") return Response.redirect(done, 303);
  if (checkout.kind === "subscription" && Date.now() - checkout.createdAt.getTime() > 24 * 3600_000) {
    return htmlPage({ title: "Link expired", status: 410, body: `<h1>This payment link has expired</h1><p>Nothing was charged. Start again from the FitLetter side panel in Chrome.</p>` });
  }

  const [{ data: intent }, user] = await Promise.all([getPaymentIntent(checkout.paymentIntentId), users.findOne({ _id: checkout.userId })]);
  if (intent.attributes.status === "succeeded" || intent.attributes.status === "processing") return Response.redirect(done, 303);

  return htmlPage({
    title: checkout.kind === "invoice" ? "Pay your FitLetter bill" : "Pay for FitLetter Pro",
    script: "/pay.js",
    body: payPageBody({
      kind: checkout.kind === "invoice" ? "invoice" : "subscription",
      yearly: checkout.plan === "pro_yearly",
      amount: intent.attributes.amount,
      failedMessage: intent.attributes.last_payment_error?.failed_message ?? null,
      publicKey: env.paymongoPublicKey,
      paymentIntentId: checkout.paymentIntentId,
      clientKey: intent.attributes.client_key,
      returnUrl: done,
      name: user?.name ?? "",
      email: user?.email ?? "",
    }),
  });
}
