import { connection } from "next/server";
import { htmlPage } from "./pages";
import { operator, type Operator } from "./legal";

/**
 * Serves a legal document. Until the operator details are set, production
 * refuses to publish a policy that doesn't say who runs LetterFit (RA 10173);
 * development shows the gaps so the text can be reviewed.
 */
export async function legalPage(title: string, render: (op: Operator) => string): Promise<Response> {
  // Read the operator details per request, so setting them takes effect without a rebuild.
  await connection();
  const op = operator();
  if (!op && process.env.NODE_ENV === "production") {
    return htmlPage({
      title,
      status: 503,
      body: `<h1>${title}</h1><p>This page isn't ready yet. Please check back soon.</p>`,
      footer: true,
    });
  }
  const shown = op ?? { name: "[LEGAL_NAME not set]", address: null, contact: "contact@example.invalid", privacy: "contact@example.invalid" };
  const notice = op ? "" : `<p class="warn-box">Development preview: set LEGAL_NAME and CONTACT_EMAIL (see .env.example). Production won't serve this page until you do.</p>`;
  return htmlPage({ title, body: notice + render(shown), wide: true, footer: true });
}
