// LetterFit pay page. Sends the card or Maya choice straight to PayMongo with the
// public key (docs: create-a-paymentmethod, attach-to-paymentintent), then follows
// PayMongo's redirect for bank or Maya approval. Nothing here goes to LetterFit.
(() => {
  const form = document.getElementById("pay");
  if (!form) return;
  const { pk, intent, clientKey, returnUrl } = { pk: form.dataset.pk, intent: form.dataset.intent, clientKey: form.dataset.clientKey, returnUrl: form.dataset.return };
  const errorBox = document.getElementById("error");
  const submit = document.getElementById("submit");
  const label = submit.textContent;
  const cardFields = document.getElementById("card-fields");
  const mayaNote = document.getElementById("maya-note");
  const auth = "Basic " + btoa(pk + ":");

  const method = () => form.querySelector('input[name="method"]:checked').value;
  form.addEventListener("change", (e) => {
    if (e.target.name !== "method") return;
    const card = method() === "card";
    cardFields.hidden = !card;
    mayaNote.hidden = card;
    for (const input of cardFields.querySelectorAll("input")) input.required = card;
  });

  // Light formatting as the user types.
  form.number.addEventListener("input", () => {
    const d = form.number.value.replace(/\D/g, "").slice(0, 19);
    form.number.value = d.replace(/(.{4})/g, "$1 ").trim();
  });
  form.exp.addEventListener("input", () => {
    const d = form.exp.value.replace(/\D/g, "").slice(0, 4);
    form.exp.value = d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d;
  });
  form.cvc.addEventListener("input", () => (form.cvc.value = form.cvc.value.replace(/\D/g, "").slice(0, 4)));

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
    submit.disabled = false;
    submit.textContent = label;
    errorBox.scrollIntoView({ block: "nearest" });
  }

  async function paymongo(path, method, attributes) {
    const res = await fetch("https://api.paymongo.com" + path, {
      method,
      headers: { Authorization: auth, "Content-Type": "application/json", Accept: "application/json" },
      body: attributes ? JSON.stringify({ data: { attributes } }) : undefined,
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const detail = body && body.errors && body.errors[0] && body.errors[0].detail;
      throw new Error(detail || "PayMongo couldn't take this payment. Please check the details and try again.");
    }
    return body.data;
  }

  async function follow(pi) {
    const s = pi.attributes.status;
    if (s === "succeeded" || s === "processing") return location.assign(returnUrl);
    if (s === "awaiting_next_action" && pi.attributes.next_action && pi.attributes.next_action.redirect) {
      return location.assign(pi.attributes.next_action.redirect.url);
    }
    const err = pi.attributes.last_payment_error;
    showError((err && err.failed_message) || "Your payment didn't go through. Please try another card or Maya.");
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.hidden = true;
    const m = method();
    let attributes;
    if (m === "card") {
      const number = form.number.value.replace(/\D/g, "");
      const [mm, yy] = form.exp.value.split("/");
      if (number.length < 13) return showError("Check your card number.");
      if (!/^\d{2}$/.test(mm || "") || !/^\d{2}$/.test(yy || "") || +mm < 1 || +mm > 12) return showError("Enter the expiry as MM/YY.");
      if (!/^\d{3,4}$/.test(form.cvc.value)) return showError("Enter the 3 or 4 digit code on the back of your card.");
      attributes = {
        type: "card",
        details: { card_number: number, exp_month: +mm, exp_year: 2000 + +yy, cvc: form.cvc.value },
        billing: { name: form.name.value.trim() || undefined, email: form.email.value || undefined },
      };
    } else {
      attributes = { type: "paymaya", billing: { email: form.email.value || undefined } };
    }
    submit.disabled = true;
    submit.textContent = "Processing…";
    try {
      const pm = await paymongo("/v1/payment_methods", "POST", attributes);
      const pi = await paymongo("/v1/payment_intents/" + encodeURIComponent(intent) + "/attach", "POST", {
        payment_method: pm.id,
        client_key: clientKey,
        return_url: returnUrl,
      });
      await follow(pi);
    } catch (err) {
      showError(err.message);
    }
  });
})();
