/*
 * Shared helpers for the Azimuth account route handlers (server-only):
 * uniform JSON errors, PocketBase error mapping, and CSRF/rate-limit guards.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { PbConfigError, PbError } from "@/lib/azimuth-pb";
import { checkCsrf } from "@/lib/azimuth-session";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export function jsonError(status: number, error: string): NextResponse {
  return NextResponse.json({ error }, { status });
}

/** Turn a thrown error into a safe JSON response (never leaks internals). */
export function mapError(e: unknown): NextResponse {
  if (e instanceof PbConfigError) {
    return jsonError(503, "Accounts are temporarily unavailable.");
  }
  if (e instanceof PbError) {
    if (e.status === 0) return jsonError(503, e.message);
    // PocketBase's own messages are safe, generic strings.
    return jsonError(e.status >= 500 ? 502 : 400, e.message || "Request failed");
  }
  return jsonError(500, "Something went wrong.");
}

/** Parse a JSON body, tolerating an empty/invalid one. */
export async function readJson(
  req: NextRequest,
): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * Guard a mutating action: CSRF + a rate limit. Returns a response to return
 * early, or null when the request may proceed.
 */
export function guard(
  req: NextRequest,
  scope: string,
  max: number,
  windowMs: number,
): NextResponse | null {
  if (!checkCsrf(req)) return jsonError(403, "Invalid request. Reload the page and try again.");
  if (!rateLimit(clientKey(req, scope), max, windowMs)) {
    return jsonError(429, "Too many attempts. Please wait a little and try again.");
  }
  return null;
}

export const str = (v: unknown): string => (typeof v === "string" ? v : "");
