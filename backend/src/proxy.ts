import { NextResponse, type NextRequest } from "next/server";

/**
 * CORS for the extension. Only origins listed in EXTENSION_ORIGINS
 * (chrome-extension://<id>) may call the API from a browser.
 */
const corsHeaders = {
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
};

function allowedOrigins(): string[] {
  return (process.env.EXTENSION_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

export function proxy(request: NextRequest) {
  const origin = request.headers.get("origin") ?? "";
  const isAllowed = allowedOrigins().includes(origin);

  if (request.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 204,
      headers: { ...(isAllowed && { "Access-Control-Allow-Origin": origin }), ...corsHeaders },
    });
  }

  const response = NextResponse.next();
  if (isAllowed) response.headers.set("Access-Control-Allow-Origin", origin);
  for (const [k, v] of Object.entries(corsHeaders)) response.headers.set(k, v);
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
