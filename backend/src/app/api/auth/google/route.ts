import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { ApiError, handle } from "@/lib/http";
import { createSessionToken, publicUser, upsertUser } from "@/lib/session";

const Body = z.object({ accessToken: z.string().min(10) });

/**
 * FR-1: the extension gets a Google access token from chrome.identity and
 * sends it here. We confirm with Google that the token was issued to our
 * OAuth client, then issue our own session token.
 */
export const POST = handle(async (request: Request) => {
  const { accessToken } = Body.parse(await request.json());

  const infoRes = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
    { cache: "no-store" },
  );
  if (!infoRes.ok) throw new ApiError(401, "google_token_invalid", "Google sign-in failed. Please try again.");
  const info = (await infoRes.json()) as { aud?: string; azp?: string; sub?: string; email?: string; email_verified?: string };

  if (info.aud !== env.googleClientId && info.azp !== env.googleClientId) {
    throw new ApiError(401, "google_token_invalid", "Google sign-in failed. Please try again.");
  }
  if (!info.email || info.email_verified !== "true" || !info.sub) {
    throw new ApiError(401, "google_email_unverified", "Your Google account email is not verified.");
  }

  const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const profile = profileRes.ok ? ((await profileRes.json()) as { name?: string }) : {};

  const user = await upsertUser({
    email: info.email,
    name: profile.name ?? null,
    authProvider: "google",
    googleSub: info.sub,
  });
  return NextResponse.json({ token: await createSessionToken(user._id), user: publicUser(user) });
});
