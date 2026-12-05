import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { collections } from "@/lib/db";
import { handle } from "@/lib/http";
import { newSecret, sendMagicLink, sha256 } from "@/lib/magic-link";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const Body = z.object({ email: z.email().max(254) });
const TTL_MS = 15 * 60 * 1000;

/**
 * FR-1 magic link, step 1. Returns a requestId the extension keeps and polls
 * with; the emailed token alone cannot sign anyone in.
 */
export const POST = handle(async (request: Request) => {
  const { email } = Body.parse(await request.json());
  // SEC-6: no flooding someone's inbox, and no mass sign-ups from one place.
  const ip = clientIp(request);
  await rateLimit(
    [
      { key: `login:email:${email.trim().toLowerCase()}`, limit: 3, windowSec: 900 },
      { key: `login:email:${email.trim().toLowerCase()}`, limit: 10, windowSec: 86_400 },
      { key: `login:ip:${ip}`, limit: 20, windowSec: 900 },
    ],
    "We've sent several sign-in links already. Check your inbox and spam folder, or wait 15 minutes and try again.",
  );
  const requestId = newSecret();
  const token = newSecret();
  const now = new Date();

  const { loginRequests } = await collections();
  await loginRequests.insertOne({
    _id: new ObjectId(),
    requestId,
    tokenHash: sha256(token),
    email: email.trim().toLowerCase(),
    verifiedAt: null,
    expiresAt: new Date(now.getTime() + TTL_MS),
    createdAt: now,
  });

  await sendMagicLink(email, token);
  return NextResponse.json({ requestId, expiresInSeconds: TTL_MS / 1000 });
});
