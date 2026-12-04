import { MongoClient, type Collection, type Db, type ObjectId } from "mongodb";
import { env } from "./env";
import type { ParsedResume } from "./schemas";

export type Plan = "free" | "pro_monthly" | "pro_yearly" | "pass";
export type PlanStatus = "active" | "past_due" | "canceled" | "expired";

export interface UserDoc {
  _id: ObjectId;
  email: string;
  name: string | null;
  authProvider: "google" | "email";
  googleSub?: string;
  plan: Plan;
  planStatus: PlanStatus;
  planExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ResumeDoc {
  _id: ObjectId;
  userId: ObjectId;
  label: string;
  fileName: string;
  /** Not stored yet: see open question "keep resume files after parsing?" */
  fileUrl: string | null;
  parsed: ParsedResume;
  /** Set once the user has reviewed the parsed data (FR-5). Unreviewed resumes are not used for drafts. */
  reviewedAt: Date | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface LoginRequestDoc {
  _id: ObjectId;
  /** Secret held by the extension; it polls with this. */
  requestId: string;
  /** SHA-256 of the token sent by email. */
  tokenHash: string;
  email: string;
  verifiedAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
}

interface Collections {
  users: Collection<UserDoc>;
  resumes: Collection<ResumeDoc>;
  loginRequests: Collection<LoginRequestDoc>;
}

const globalForMongo = globalThis as unknown as { _letterfitMongo?: Promise<Db> };

async function connect(): Promise<Db> {
  const client = new MongoClient(env.mongoUri);
  await client.connect();
  const db = client.db(env.mongoDb);
  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("resumes").createIndex({ userId: 1, createdAt: -1 }),
    db.collection("loginRequests").createIndex({ requestId: 1 }, { unique: true }),
    db.collection("loginRequests").createIndex({ tokenHash: 1 }, { unique: true }),
    // MongoDB deletes expired login requests on its own.
    db.collection("loginRequests").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
  return db;
}

export async function getDb(): Promise<Db> {
  globalForMongo._letterfitMongo ??= connect().catch((err) => {
    globalForMongo._letterfitMongo = undefined;
    throw err;
  });
  return globalForMongo._letterfitMongo;
}

export async function collections(): Promise<Collections> {
  const db = await getDb();
  return {
    users: db.collection<UserDoc>("users"),
    resumes: db.collection<ResumeDoc>("resumes"),
    loginRequests: db.collection<LoginRequestDoc>("loginRequests"),
  };
}
