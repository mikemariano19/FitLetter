// Builds the extension for the Chrome Web Store and zips it: npm run package -w extension
//
// Refuses to package a build that would not work for real users:
// - VITE_API_URL must be the https backend (set it in extension/.env.production.local)
// - VITE_GOOGLE_CLIENT_ID must be set
// - no "localhost" left in the bundle
// The dev-only manifest "key" is removed: the store assigns the extension's ID itself.
import { execSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";
import { loadEnv } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const fail = (msg) => {
  console.error(`\n✗ ${msg}\n`);
  process.exit(1);
};

const env = loadEnv("production", root, "");
if (!env.VITE_API_URL?.startsWith("https://")) fail("VITE_API_URL must be your https backend. Set it in extension/.env.production.local.");
if (!env.VITE_GOOGLE_CLIENT_ID) fail("VITE_GOOGLE_CLIENT_ID is not set.");

execSync("npx vite build --mode production", { cwd: root, stdio: "inherit", env: { ...process.env, NODE_ENV: "production" } });

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(p);
  }
};
walk(dist);

const manifestPath = join(dist, "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
delete manifest.key;
if (String(manifest.oauth2?.client_id ?? "").startsWith("SET_")) fail("The Google OAuth client ID is missing from the manifest.");
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

for (const f of files.filter((f) => f.endsWith(".js") || f.endsWith(".html"))) {
  if (readFileSync(f, "utf8").includes("localhost")) fail(`${relative(dist, f)} still mentions localhost. Check VITE_API_URL.`);
}

// A minimal zip writer (deflate, no dependencies).
const entries = [];
const chunks = [];
let offset = 0;
for (const f of files.sort()) {
  const name = Buffer.from(relative(dist, f).split("\\").join("/"));
  const data = readFileSync(f);
  const packed = deflateRawSync(data, { level: 9 });
  const crc = crc32(data);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4); // version needed
  header.writeUInt16LE(0x0800, 6); // UTF-8 names
  header.writeUInt16LE(8, 8); // deflate
  header.writeUInt32LE(0, 10); // time and date: zero keeps builds reproducible
  header.writeUInt32LE(crc, 14);
  header.writeUInt32LE(packed.length, 18);
  header.writeUInt32LE(data.length, 22);
  header.writeUInt16LE(name.length, 26);
  header.writeUInt16LE(0, 28);
  chunks.push(header, name, packed);
  entries.push({ name, crc, packedSize: packed.length, size: data.length, offset });
  offset += header.length + name.length + packed.length;
}
const centralStart = offset;
for (const e of entries) {
  const c = Buffer.alloc(46);
  c.writeUInt32LE(0x02014b50, 0);
  c.writeUInt16LE(20, 4);
  c.writeUInt16LE(20, 6);
  c.writeUInt16LE(0x0800, 8);
  c.writeUInt16LE(8, 10);
  c.writeUInt32LE(0, 12);
  c.writeUInt32LE(e.crc, 16);
  c.writeUInt32LE(e.packedSize, 20);
  c.writeUInt32LE(e.size, 24);
  c.writeUInt16LE(e.name.length, 28);
  c.writeUInt32LE(e.offset, 42);
  chunks.push(c, e.name);
  offset += c.length + e.name.length;
}
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(entries.length, 8);
end.writeUInt16LE(entries.length, 10);
end.writeUInt32LE(offset - centralStart, 12);
end.writeUInt32LE(centralStart, 16);
chunks.push(end);

const out = join(root, "release", `letterfit-${manifest.version}.zip`);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.concat(chunks));
console.log(`\n✓ ${relative(root, out)}: ${entries.length} files, version ${manifest.version}, API ${env.VITE_API_URL}\n`);
