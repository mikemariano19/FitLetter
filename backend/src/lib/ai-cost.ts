/**
 * NFR-4: Claude API list prices in US dollars per million tokens.
 * Source: https://platform.claude.com/docs/en/about-claude/pricing.md, read 2026-12-05.
 * Haiku 5.5's prices rise for prompts over 100,000 tokens; FitLetter's prompts
 * are a resume plus a job post, far below that. Check this table when models
 * or prices change: an unknown model counts at the Sonnet price, so cost is
 * overstated, never hidden.
 */
const USD_PER_MTOK: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
};
const FALLBACK = USD_PER_MTOK["claude-sonnet-5-5"];

export type TokenTotals = Record<string, { input?: number; output?: number; calls?: number }>;

export function costUsd(tokens: TokenTotals | null | undefined): number {
  let usd = 0;
  for (const [model, t] of Object.entries(tokens ?? {})) {
    const p = USD_PER_MTOK[model] ?? FALLBACK;
    usd += ((t.input ?? 0) * p.input + (t.output ?? 0) * p.output) / 1_000_000;
  }
  return usd;
}
