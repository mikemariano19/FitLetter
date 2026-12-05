import { peso } from "./email";
import { esc } from "./pages";

/** Markup of the Pro pay page; pure, so it can be previewed without a database. */
export function payPageBody(p: {
  kind: "subscription" | "invoice";
  yearly: boolean;
  /** centavos */
  amount: number;
  failedMessage: string | null;
  publicKey: string;
  paymentIntentId: string;
  clientKey: string;
  returnUrl: string;
  name: string;
  email: string;
}): string {
  const title = p.kind === "invoice" ? "Pay your FitLetter bill" : "Pay for FitLetter Pro";
  const amount = peso(p.amount);
  const yearly = p.yearly;
  const failed = p.failedMessage;
  const checkout = { kind: p.kind, paymentIntentId: p.paymentIntentId };
  const intent = { attributes: { client_key: p.clientKey } };
  const done = p.returnUrl;
  const user = { name: p.name, email: p.email };
  return `
<h1>${title}</h1>
<p>${checkout.kind === "invoice" ? "Pay now to keep Pro." : "Unlimited job checks and cover letters, all three tones, 5 resumes and an unlimited tracker."}</p>
<div class="card">
  <div class="row"><strong>FitLetter Pro, ${yearly ? "yearly" : "monthly"}</strong><span class="price">${amount}</span></div>
  <p class="small" style="margin-top:4px">${
    checkout.kind === "invoice" ? "Your overdue payment." : `Renews every ${yearly ? "year" : "month"}. Cancel anytime in FitLetter Settings.`
  }</p>
</div>
${failed ? `<div class="alert" role="alert">Your last try didn't go through: ${esc(failed)}</div>` : ""}
<div id="error" class="alert" role="alert" hidden></div>
<form id="pay" novalidate
  data-pk="${esc(p.publicKey)}" data-intent="${esc(checkout.paymentIntentId)}"
  data-client-key="${esc(intent.attributes.client_key)}" data-return="${esc(done)}">
  <fieldset style="border:0;padding:0;margin:0">
    <legend class="small" style="margin-bottom:6px">Pay with</legend>
    <div class="methods">
      <label><input type="radio" name="method" value="card" checked>Card</label>
      <label><input type="radio" name="method" value="paymaya">Maya</label>
    </div>
  </fieldset>
  <div id="card-fields">
    <div class="field"><label for="name">Name on card</label><input type="text" id="name" name="name" autocomplete="cc-name" value="${esc(user?.name ?? "")}" required></div>
    <div class="field"><label for="number">Card number</label><input type="text" id="number" name="number" inputmode="numeric" autocomplete="cc-number" placeholder="1234 5678 9012 3456" required></div>
    <div class="two">
      <div class="field"><label for="exp">Expiry</label><input type="text" id="exp" name="exp" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY" required></div>
      <div class="field"><label for="cvc">CVC</label><input type="text" id="cvc" name="cvc" inputmode="numeric" autocomplete="cc-csc" placeholder="123" required></div>
    </div>
    <p class="small" style="margin-bottom:16px">Visa or Mastercard. Your bank may ask you to confirm.</p>
  </div>
  <div id="maya-note" hidden><p class="small" style="margin-bottom:16px">You'll log in to Maya to approve the payment, then come back here.</p></div>
  <input type="hidden" name="email" value="${esc(user?.email ?? "")}">
  <button class="btn" type="submit" id="submit">Pay ${amount}</button>
  <p class="small" style="margin-top:12px;text-align:center">Your card or Maya details go straight to PayMongo. FitLetter never sees them.</p>
</form>`;
}
