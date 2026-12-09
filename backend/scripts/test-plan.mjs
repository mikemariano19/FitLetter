// Local testing only: change a test account's plan or clear its usage, so plan
// limits don't block testing. Never use it to give a real user a plan: plan
// changes for customers come only from PayMongo webhooks (BR-2).
//   npm run test:plan -w backend                     list accounts with plan and usage
//   npm run test:plan -w backend -- you@x.com pro    Pro for 30 days (no payment)
//   npm run test:plan -w backend -- you@x.com free   back to Free
//   npm run test:plan -w backend -- you@x.com reset  clear this account's usage counts
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "fitletter";
if (!uri) {
  console.error("MONGODB_URI is not set in backend/.env.local.");
  process.exit(1);
}

const [email, action] = process.argv.slice(2);
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
try {
  await client.connect();
  const db = client.db(dbName);
  const users = db.collection("users");
  const usage = db.collection("usage");

  if (!email) {
    for (const u of await users.find({}, { projection: { email: 1, plan: 1, planStatus: 1 } }).toArray()) {
      const rows = await usage.find({ userId: u._id }).sort({ periodStart: -1 }).limit(1).toArray();
      const now = rows[0] ? `letters ${rows[0].drafts}, checks ${rows[0].matchChecks}` : "no usage";
      console.log(`${u.email}  ${u.plan}/${u.planStatus}  ${now}`);
    }
    process.exit(0);
  }

  const user = await users.findOne({ email: email.toLowerCase() });
  if (!user) {
    console.error(`No account for ${email}. Run without arguments to list accounts.`);
    process.exit(1);
  }

  const now = new Date();
  if (action === "pro") {
    const until = new Date(now.getTime() + 30 * 86_400_000);
    await users.updateOne(
      { _id: user._id },
      { $set: { plan: "pro_monthly", planStatus: "active", planExpiresAt: until, graceEndsAt: null, updatedAt: now } },
    );
    console.log(`${email} is Pro until ${until.toDateString()} (test only, no payment).`);
  } else if (action === "free") {
    await users.updateOne(
      { _id: user._id },
      { $set: { plan: "free", planStatus: "active", planExpiresAt: null, subscriptionId: null, graceEndsAt: null, updatedAt: now } },
    );
    console.log(`${email} is back on Free.`);
  } else if (action === "reset") {
    const { deletedCount } = await usage.deleteMany({ userId: user._id });
    console.log(`Cleared ${deletedCount} usage record(s) for ${email}.`);
  } else {
    console.error('Action must be "pro", "free" or "reset".');
    process.exit(1);
  }
} finally {
  await client.close();
}
