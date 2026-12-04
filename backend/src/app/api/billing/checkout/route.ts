import { handle, ApiError } from "@/lib/http";
import { CheckoutSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

/**
 * Section 5.4 step 3: create a PayMongo checkout and return its URL (BR-1).
 * Milestone 4 fills this in; until then the panel shows this message.
 */
export const POST = handle(async (request: Request) => {
  await requireUser(request);
  CheckoutSchema.parse(await request.json());
  throw new ApiError(
    503,
    "billing_unavailable",
    "Upgrades aren't open yet. Your free uses come back on the 1st of each month.",
  );
});
