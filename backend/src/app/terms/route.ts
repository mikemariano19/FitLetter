import { termsHtml } from "@/lib/legal";
import { legalPage } from "@/lib/legal-page";

export async function GET() {
  return legalPage("Terms of use", termsHtml);
}
