import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { ApiError } from "./http";

/**
 * Fetching a URL the user typed (SEC: SSRF). Only public http(s) on the
 * standard ports. The address check runs inside the socket's own DNS lookup,
 * so the address checked is the address connected to (no DNS rebinding), and
 * every redirect is checked again.
 */

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  blocked.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
  ["2001:db8::", 32],
  ["64:ff9b::", 96],
] as const)
  blocked.addSubnet(net, prefix, "ipv6");

function isPublic(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  if (family === 6) {
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
    if (mapped) return !blocked.check(mapped[1], "ipv4");
    return !blocked.check(address, "ipv6");
  }
  return false;
}

const UNREACHABLE = "We couldn't open that link. Check that it's a public web page and try again.";

const safeLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    const list = (Array.isArray(addresses) ? addresses : [addresses]) as LookupAddress[];
    const bad = list.find((a) => !isPublic(a.address));
    if (bad || list.length === 0) return callback(new Error("blocked_address"), "", 4);
    if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

export function checkUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new ApiError(400, "bad_url", "That doesn't look like a link. Paste the full address, starting with https://");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new ApiError(400, "bad_url", "Use a web link that starts with https://");
  }
  if (url.username || url.password || (url.port && url.port !== "80" && url.port !== "443")) {
    throw new ApiError(400, "bad_url", "Use an ordinary public web link.");
  }
  if (isIP(url.hostname.replace(/^\[|\]$/g, "")) && !isPublic(url.hostname.replace(/^\[|\]$/g, ""))) {
    throw new ApiError(400, "bad_url", "Use a public web link.");
  }
  if (/^(localhost|.*\.local|.*\.internal|.*\.localhost)$/i.test(url.hostname)) {
    throw new ApiError(400, "bad_url", "Use a public web link.");
  }
  return url;
}

export interface Fetched {
  url: URL;
  status: number;
  contentType: string;
  body: string;
}

/** GET a public URL: at most 3 redirects, 8 seconds, `maxBytes` of body. */
export async function safeFetch(
  raw: string | URL,
  { headers = {}, maxBytes = 1_500_000, timeoutMs = 8000 }: { headers?: Record<string, string>; maxBytes?: number; timeoutMs?: number } = {},
): Promise<Fetched> {
  let url = typeof raw === "string" ? checkUrl(raw) : raw;
  for (let hop = 0; hop <= 3; hop++) {
    const res = await getOnce(url, headers, maxBytes, timeoutMs);
    if (res.status >= 300 && res.status < 400 && res.location) {
      url = checkUrl(new URL(res.location, url).toString());
      continue;
    }
    return { url, status: res.status, contentType: res.contentType, body: res.body };
  }
  throw new ApiError(422, "link_unreadable", "That link redirects too many times.");
}

function getOnce(url: URL, headers: Record<string, string>, maxBytes: number, timeoutMs: number) {
  return new Promise<{ status: number; contentType: string; location: string | null; body: string }>((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.get(
      url,
      {
        lookup: safeLookup,
        headers: { "user-agent": "FitLetterBot/1.0 (+project reader)", accept: "text/html,text/plain,application/json;q=0.9,*/*;q=0.5", ...headers },
        timeout: timeoutMs,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const contentType = String(res.headers["content-type"] ?? "");
        const location = typeof res.headers.location === "string" ? res.headers.location : null;
        if (status >= 300 && status < 400) {
          res.resume();
          return resolve({ status, contentType, location, body: "" });
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > maxBytes) {
            // Keep what fits: the start of a page holds its title and summary.
            res.destroy();
            return;
          }
          chunks.push(c);
        });
        res.on("close", () => resolve({ status, contentType, location, body: Buffer.concat(chunks).toString("utf8") }));
        res.on("error", () => resolve({ status, contentType, location, body: Buffer.concat(chunks).toString("utf8") }));
      },
    );
    const deadline = setTimeout(() => req.destroy(new Error("timeout")), timeoutMs);
    req.on("close", () => clearTimeout(deadline));
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (err) => {
      clearTimeout(deadline);
      if (err.message === "timeout") return reject(new ApiError(422, "link_unreadable", "That page took too long to answer. Try again, or fill in the details yourself."));
      reject(new ApiError(422, "link_unreadable", UNREACHABLE));
    });
  });
}
