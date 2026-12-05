import { ObjectId } from "mongodb";
import { collections, type UserDoc } from "./db";
import { ApiError } from "./http";

/**
 * SEC-6: fixed-window counters in MongoDB, so every serverless instance shares
 * them. Each window is one document that MongoDB deletes when it expires.
 * These limits stop scripted abuse; plans and monthly limits are separate (BR-3).
 */
interface Rule {
  key: string;
  limit: number;
  windowSec: number;
}

const SLOW_DOWN = "You're going a bit fast. Please wait a minute and try again.";

export async function rateLimit(rules: Rule[], message = SLOW_DOWN): Promise<void> {
  const { rateLimits } = await collections();
  const now = Date.now();
  for (const r of rules) {
    const windowMs = r.windowSec * 1000;
    const start = Math.floor(now / windowMs) * windowMs;
    const doc = await rateLimits.findOneAndUpdate(
      { key: `${r.key}:${r.windowSec}:${start}` },
      { $inc: { count: 1 }, $setOnInsert: { _id: new ObjectId(), expiresAt: new Date(start + windowMs) } },
      { upsert: true, returnDocument: "after" },
    );
    if (doc && doc.count > r.limit) {
      throw new ApiError(429, "rate_limited", message, Math.ceil((start + windowMs - now) / 1000));
    }
  }
}

/**
 * The caller's IP. On Vercel, x-forwarded-for is set by the platform, not the
 * client. Many Philippine mobile users share one carrier IP, so IP limits are
 * kept well above what one person needs.
 */
export function clientIp(request: Request): string {
  return request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/** Every route that calls Claude. A busy job seeker makes a few calls a minute at most. */
export function aiRateLimit(request: Request, user: UserDoc): Promise<void> {
  const ip = clientIp(request);
  return rateLimit([
    { key: `ai:user:${user._id.toHexString()}`, limit: 10, windowSec: 60 },
    { key: `ai:user:${user._id.toHexString()}`, limit: 80, windowSec: 3600 },
    { key: `ai:ip:${ip}`, limit: 60, windowSec: 60 },
    { key: `ai:ip:${ip}`, limit: 600, windowSec: 3600 },
  ]);
}
