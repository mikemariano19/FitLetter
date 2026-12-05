import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { runMetered } from "./meter";

/** An error with an HTTP status and a stable code the extension can switch on. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    /** Seconds, sent as Retry-After (SEC-6). */
    public retryAfter?: number,
  ) {
    super(message);
  }
}

export function errorResponse(err: unknown): Response {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message } },
      { status: err.status, headers: err.retryAfter ? { "Retry-After": String(err.retryAfter) } : undefined },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: { code: "invalid_input", message: "Some fields are missing or invalid.", issues: err.issues } },
      { status: 400 },
    );
  }
  console.error(err);
  return NextResponse.json(
    { error: { code: "server_error", message: "Something went wrong on our side. Please try again." } },
    { status: 500 },
  );
}

/** Wraps a route handler so thrown errors become JSON error responses, and meters its AI calls (NFR-4). */
export function handle<Args extends unknown[]>(fn: (...args: Args) => Promise<Response>) {
  return (...args: Args): Promise<Response> =>
    runMetered(async () => {
      try {
        return await fn(...args);
      } catch (err) {
        // Next signals "this route needs a real request" by throwing during build-time prerendering. Let it through.
        unstable_rethrow(err);
        return errorResponse(err);
      }
    });
}
