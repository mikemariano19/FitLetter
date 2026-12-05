function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export const env = {
  get mongoUri() {
    return required("MONGODB_URI");
  },
  get mongoDb() {
    return process.env.MONGODB_DB ?? "fitletter";
  },
  get sessionSecret() {
    const secret = required("SESSION_SECRET");
    if (secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
    return secret;
  },
  get googleClientId() {
    return required("GOOGLE_CLIENT_ID");
  },
  get extensionOrigins(): string[] {
    return (process.env.EXTENSION_ORIGINS ?? "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean);
  },
  get appUrl() {
    return process.env.APP_URL ?? "http://localhost:3000";
  },
  get resendApiKey() {
    return process.env.RESEND_API_KEY || null;
  },
  get emailFrom() {
    return process.env.EMAIL_FROM ?? "FitLetter <login@example.com>";
  },
  // ── PayMongo (section 5). Keys stay on the server (SEC-3), except the public key the pay page needs.
  get paymongoSecretKey() {
    return required("PAYMONGO_SECRET_KEY");
  },
  get paymongoPublicKey() {
    return required("PAYMONGO_PUBLIC_KEY");
  },
  get paymongoWebhookSecret() {
    return required("PAYMONGO_WEBHOOK_SECRET");
  },
  /** Plan ids printed by `npm run paymongo:setup -w backend`. */
  get paymongoPlanMonthly() {
    return required("PAYMONGO_PLAN_PRO_MONTHLY");
  },
  get paymongoPlanYearly() {
    return required("PAYMONGO_PLAN_PRO_YEARLY");
  },
  /** Live keys start with sk_live_; events from the other mode are ignored. */
  get paymongoLivemode() {
    return (process.env.PAYMONGO_SECRET_KEY ?? "").startsWith("sk_live_");
  },
  // ── Launch (milestone 6). Shown on /privacy and /terms (SEC-9, RA 10173: who runs FitLetter and how to reach them).
  /** The person or registered business that runs FitLetter, e.g. "Juan dela Cruz (FitLetter)". */
  get legalName() {
    return process.env.LEGAL_NAME?.trim() || null;
  },
  get legalAddress() {
    return process.env.LEGAL_ADDRESS?.trim() || null;
  },
  /** Support, refunds and feedback. */
  get contactEmail() {
    return process.env.CONTACT_EMAIL?.trim() || null;
  },
  /** Privacy requests; the Data Protection Officer's address if there is one. */
  get privacyEmail() {
    return process.env.PRIVACY_EMAIL?.trim() || process.env.CONTACT_EMAIL?.trim() || null;
  },
  /** Gets the daily AI cost alert (NFR-4). */
  get adminEmail() {
    return process.env.ADMIN_EMAIL?.trim() || null;
  },
  /** Pesos per US dollar, to compare AI cost (USD) with plan prices (PHP). Update it now and then. */
  get usdPhpRate() {
    const n = Number(process.env.USD_PHP_RATE);
    return Number.isFinite(n) && n > 0 ? n : null;
  },
  get chromeStoreUrl() {
    return process.env.CHROME_STORE_URL?.trim() || null;
  },
  /** Vercel Cron sends it as a Bearer token. */
  get cronSecret() {
    return required("CRON_SECRET");
  },
};
