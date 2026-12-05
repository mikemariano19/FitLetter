import { privacyHtml } from "@/lib/legal";
import { legalPage } from "@/lib/legal-page";

/** SEC-9: the published privacy policy. Linked from the extension and the store listing. */
export async function GET() {
  return legalPage("Privacy policy", privacyHtml);
}
