import { NextResponse } from "next/server";
import { z } from "zod";
import { collections } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { createSessionToken, publicUser, upsertUser } from "@/lib/session";

const Body = z.object({ requestId: z.string().min(20) });

/** FR-1 magic link, step 3: the extension polls until the link is clicked. */
export const POST = handle(async (request: Request) => {
  const { requestId } = Body.parse(await request.json());
  const { loginRequests } = await collections();
  const login = await loginRequests.findOne({ requestId });

  if (!login || login.expiresAt < new Date()) {
    throw new ApiError(410, "link_expired", "The sign-in link expired. Please request a new one.");
  }
  if (!login.verifiedAt) return NextResponse.json({ status: "pending" });

  // One use only: delete before issuing the session.
  const deleted = await loginRequests.deleteOne({ _id: login._id });
  if (deleted.deletedCount !== 1) throw new ApiError(410, "link_expired", "The sign-in link was already used.");

  const user = await upsertUser({ email: login.email, name: null, authProvider: "email" });
  return NextResponse.json({ status: "signed_in", token: await createSessionToken(user._id), user: publicUser(user) });
});
