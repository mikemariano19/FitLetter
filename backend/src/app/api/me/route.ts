import { NextResponse } from "next/server";
import { handle } from "@/lib/http";
import { limitsFor } from "@/lib/plans";
import { publicUser, requireUser } from "@/lib/session";

export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  return NextResponse.json({ user: publicUser(user), limits: limitsFor(user) });
});
