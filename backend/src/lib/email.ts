import { Resend } from "resend";
import { env } from "./env";

/** Plain-text email. In development without RESEND_API_KEY it is printed to the server log. */
export async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  const apiKey = env.resendApiKey;
  if (!apiKey) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is required in production");
    console.info(`[dev] Email to ${to}: ${subject}\n${text}`);
    return;
  }
  const { error } = await new Resend(apiKey).emails.send({ from: env.emailFrom, to, subject, text });
  if (error) throw new Error(`Resend failed: ${error.message}`);
}

export function peso(centavos: number): string {
  return `₱${(centavos / 100).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function longDate(d: Date): string {
  return d.toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric", timeZone: "Asia/Manila" });
}
