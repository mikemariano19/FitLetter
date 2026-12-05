import { createHash, randomBytes } from "node:crypto";
import { Resend } from "resend";
import { env } from "./env";

export function newSecret(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export async function sendMagicLink(email: string, token: string): Promise<void> {
  const link = `${env.appUrl}/api/auth/email/verify?token=${encodeURIComponent(token)}`;
  const apiKey = env.resendApiKey;
  if (!apiKey) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is required in production");
    console.info(`[dev] Magic link for ${email}: ${link}`);
    return;
  }
  const { error } = await new Resend(apiKey).emails.send({
    from: env.emailFrom,
    to: email,
    subject: "Your FitLetter sign-in link",
    text: `Click to sign in to FitLetter:\n\n${link}\n\nThe link works once and expires in 15 minutes. If you didn't ask for it, ignore this email.`,
  });
  if (error) throw new Error(`Resend failed: ${error.message}`);
}
