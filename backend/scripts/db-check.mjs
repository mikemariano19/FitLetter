// Checks the MongoDB connection in .env.local before you deploy:
//   npm run db:check -w backend
// It connects, pings, and writes then deletes one test document, so it proves
// the address, the password, the network access list and write permission.
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "fitletter";

if (!uri) {
  console.error("MONGODB_URI is not set. Add it to backend/.env.local (copy .env.example).");
  process.exit(1);
}
if (!uri.startsWith("mongodb+srv://") && !uri.startsWith("mongodb://")) {
  console.error("MONGODB_URI should start with mongodb+srv:// (copy it from Atlas: Connect > Drivers).");
  process.exit(1);
}
if (/@[^/]*\bexample\b/.test(uri)) {
  console.error("MONGODB_URI is still the example. Paste your own from Atlas: Connect > Drivers.");
  process.exit(1);
}
if (uri.includes("<db_password>") || uri.includes("<password>")) {
  console.error("Replace <db_password> in MONGODB_URI with the database user's password.");
  process.exit(1);
}

const host = uri.replace(/^mongodb(\+srv)?:\/\/[^@]*@/, "").split(/[/?]/)[0];
console.log(`Connecting to ${host}, database "${dbName}"...`);

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
try {
  await client.connect();
  const db = client.db(dbName);
  await db.command({ ping: 1 });
  const { version } = await db.admin().command({ buildInfo: 1 });
  console.log(`Connected. MongoDB ${version}.`);

  const check = db.collection("_connectionCheck");
  const { insertedId } = await check.insertOne({ at: new Date() });
  await check.deleteOne({ _id: insertedId });
  await check.drop().catch(() => {});
  console.log("Write test passed: the user can read and write.");

  const collections = await db.listCollections().toArray();
  console.log(
    collections.length
      ? `Collections: ${collections.map((c) => c.name).sort().join(", ")}`
      : "No collections yet. The backend creates them and their indexes on first start.",
  );
  console.log("\nThe database is ready.");
} catch (err) {
  const msg = String(err?.message ?? err);
  console.error(`\nCould not use the database: ${msg}\n`);
  if (/bad auth|authentication failed/i.test(msg)) {
    console.error("The username or password is wrong. In Atlas: Database Access > edit the user > set a new password.");
    console.error("If the password has symbols like @ : / ? # %, URL-encode them or pick a password of letters and numbers.");
  } else if (/ENOTFOUND|querySrv|ECONNREFUSED/i.test(msg)) {
    console.error("The cluster address can't be found. Copy the connection string again from Atlas: Connect > Drivers.");
  } else if (/timed out|Server selection|ETIMEDOUT/i.test(msg)) {
    console.error("Atlas didn't answer. In Atlas: Network Access > Add IP Address > Allow access from anywhere (0.0.0.0/0).");
  } else if (/not authorized|Unauthorized/i.test(msg)) {
    console.error('The user can\'t write. In Atlas: Database Access > edit the user > role "Read and write to any database".');
  }
  process.exitCode = 1;
} finally {
  await client.close();
}
