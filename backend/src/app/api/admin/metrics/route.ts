import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { launchMetrics } from "@/lib/metrics";

/**
 * SRD 11.2 launch metrics as JSON, for the operator only:
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://<backend>/api/admin/metrics
 * No emails or other personal details: users appear only as ids.
 */
export async function GET(request: Request) {
  if (request.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await launchMetrics(), { headers: { "cache-control": "no-store" } });
}
