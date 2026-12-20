import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { loadApplication, publicMessages } from "@/lib/application-context";
import { writeMessage } from "@/lib/apply-ai";
import { collections } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { aiRateLimit } from "@/lib/rate-limit";
import { MESSAGE_KINDS } from "@/lib/schemas";
import { requireUser } from "@/lib/session";
import { DAY } from "@/lib/tracker";
import { assertFairUse, recordUse } from "@/lib/usage";

const Body = z.object({ kind: z.enum(MESSAGE_KINDS) });

const ago = (d: Date) => {
  const days = Math.max(0, Math.round((Date.now() - d.getTime()) / DAY));
  return days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
};

/**
 * A follow-up (no reply yet) or thank-you (after an interview) message for one
 * tracked job, built from the letter the user sent. Each call writes a new one
 * and keeps it. Every plan; one AI action.
 */
export const POST = handle(async (request: NextRequest, ctx: RouteContext<"/api/applications/[id]/message">) => {
  const user = await requireUser(request);
  await aiRateLimit(request, user);
  const { id } = await ctx.params;
  const { kind } = Body.parse(await request.json());
  const { row, job, resume } = await loadApplication(user, id);
  if (row.status === "drafted") throw new ApiError(409, "not_applied", "Mark this job as applied first.");

  await assertFairUse(user);
  // Interview notes: the most recent interview on or before today, else the next one.
  const interviews = (row.events ?? []).filter((e) => e.kind === "interview").sort((a, b) => a.at.getTime() - b.at.getTime());
  const interview = interviews.filter((e) => e.at.getTime() <= Date.now()).at(-1) ?? interviews[0];
  const written = await writeMessage({
    kind,
    resume: resume?.parsed ?? null,
    name: resume?.parsed.name ?? user.name,
    job: { title: job.title, company: job.company, description: job.description },
    letterText: row.letterText,
    appliedAgo: row.appliedAt ? ago(row.appliedAt) : null,
    interviewNotes: interview?.note || null,
  });
  await recordUse(user._id, null, 1);

  const { applications } = await collections();
  const saved = { ...written, createdAt: new Date() };
  const updated = await applications.findOneAndUpdate(
    { _id: row._id, userId: user._id },
    { $set: { [`messages.${kind}`]: saved } },
    { returnDocument: "after" },
  );
  return NextResponse.json({ messages: publicMessages(updated?.messages) }, { status: 201 });
});
