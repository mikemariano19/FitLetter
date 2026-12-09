import { isPaid } from "./plans";
import { SignJWT, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { collections, type UserDoc } from "./db";
import { env } from "./env";
import { ApiError } from "./http";
import { meterUser } from "./meter";

const ISSUER = "fitletter";
const SESSION_DAYS = 30;

function key() {
  return new TextEncoder().encode(env.sessionSecret);
}

export async function createSessionToken(userId: ObjectId): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId.toHexString())
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(key());
}

/** Reads the Bearer token and loads the user, or throws 401. */
export async function requireUser(request: Request): Promise<UserDoc> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) throw new ApiError(401, "unauthenticated", "Please sign in.");

  let sub: string | undefined;
  try {
    const { payload } = await jwtVerify(token, key(), { issuer: ISSUER, algorithms: ["HS256"] });
    sub = payload.sub;
  } catch {
    throw new ApiError(401, "session_expired", "Your session has ended. Please sign in again.");
  }
  if (!sub || !ObjectId.isValid(sub)) throw new ApiError(401, "unauthenticated", "Please sign in.");

  const { users } = await collections();
  const user = await users.findOne({ _id: new ObjectId(sub) });
  if (!user) throw new ApiError(401, "unauthenticated", "Please sign in.");
  meterUser(user._id);
  // Weekly active users: one write an hour per user at most.
  const now = new Date();
  if (!user.lastSeenAt || now.getTime() - user.lastSeenAt.getTime() > 3_600_000) {
    await users.updateOne({ _id: user._id }, { $set: { lastSeenAt: now } });
  }
  return user;
}

/** Shape of the user sent to the extension. Plan data is for display only (BR-3). */
export function publicUser(user: UserDoc) {
  return {
    id: user._id.toHexString(),
    email: user.email,
    name: user.name,
    plan: user.plan,
    planStatus: user.planStatus,
    planExpiresAt: user.planExpiresAt?.toISOString() ?? null,
    /** BR-4: past due keeps Pro until this moment. */
    graceEndsAt: user.graceEndsAt?.toISOString() ?? null,
    /** FR-21: a subscription that renews and can be canceled. */
    renews: !!user.subscriptionId && (user.planStatus === "active" || user.planStatus === "past_due"),
    paid: isPaid(user),
    letterRules: user.letterRules ?? "",
  };
}

export async function upsertUser(input: {
  email: string;
  name: string | null;
  authProvider: UserDoc["authProvider"];
  googleSub?: string;
}): Promise<UserDoc> {
  const { users } = await collections();
  const now = new Date();
  const email = input.email.trim().toLowerCase();
  const user = await users.findOneAndUpdate(
    { email },
    {
      $set: { updatedAt: now, ...(input.googleSub && { googleSub: input.googleSub }) },
      $setOnInsert: {
        email,
        name: input.name,
        authProvider: input.authProvider,
        plan: "free",
        planStatus: "active",
        planExpiresAt: null,
        createdAt: now,
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  if (!user) throw new Error("User upsert returned nothing");
  return user;
}
