import { AsyncLocalStorage } from "node:async_hooks";
import { ObjectId } from "mongodb";
import { collections } from "./db";
import { currentPeriodStart } from "./usage";

/**
 * NFR-4: what each user's AI calls cost us. Every API request runs inside a
 * meter (see handle() in http.ts); logAiCall adds each Claude call's tokens and
 * requireUser names the user. When the request ends, the tokens are added to
 * that user's usage record for the month. Failed calls count here too: they
 * cost money even though they never use up a credit (NFR-3).
 *
 * Only model names and token counts are stored, never prompts or replies.
 */
interface Meter {
  userId: ObjectId | null;
  calls: { model: string; input: number; output: number }[];
}

const store = new AsyncLocalStorage<Meter>();

export function runMetered<T>(fn: () => Promise<T>): Promise<T> {
  return store.run({ userId: null, calls: [] }, async () => {
    try {
      return await fn();
    } finally {
      await flush();
    }
  });
}

export function meterUser(userId: ObjectId): void {
  const m = store.getStore();
  if (m) m.userId = userId;
}

export function meterCall(model: string, input: number, output: number): void {
  store.getStore()?.calls.push({ model, input, output });
}

/** Model ids become field names: keep them to safe characters. */
const field = (model: string) => model.replace(/[^a-z0-9-]/gi, "_");

/**
 * Saves the tokens metered so far. handle() does this when the handler returns;
 * a streamed response keeps working after that, so it calls this itself at the end.
 */
export async function flushMeter(): Promise<void> {
  return flush();
}

async function flush(): Promise<void> {
  const m = store.getStore();
  if (!m?.userId || m.calls.length === 0) return;
  const inc: Record<string, number> = {};
  for (const c of m.calls) {
    const f = `tokens.${field(c.model)}`;
    inc[`${f}.input`] = (inc[`${f}.input`] ?? 0) + c.input;
    inc[`${f}.output`] = (inc[`${f}.output`] ?? 0) + c.output;
    inc[`${f}.calls`] = (inc[`${f}.calls`] ?? 0) + 1;
  }
  m.calls = [];
  try {
    const { usage } = await collections();
    const now = new Date();
    await usage.updateOne(
      { userId: m.userId, periodStart: currentPeriodStart(now) },
      {
        $inc: inc,
        $set: { updatedAt: now },
        $setOnInsert: { _id: new ObjectId(), matchChecks: 0, drafts: 0, aiActions: 0, createdAt: now },
      },
      { upsert: true },
    );
  } catch (err) {
    // Cost tracking must never fail the user's request.
    console.error("meter flush failed", err);
  }
}
