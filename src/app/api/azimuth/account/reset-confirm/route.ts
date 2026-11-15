import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { confirmPasswordReset, PbError } from "@/lib/azimuth-pb";
import { jsonError, mapError, readJson, str } from "@/lib/azimuth-api";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.nextUrl.host) return jsonError(403, "Invalid request.");
    } catch {
      return jsonError(403, "Invalid request.");
    }
  }
  if (!rateLimit(clientKey(req, "az-reset-confirm"), 10, 15 * 60_000)) {
    return jsonError(429, "Too many attempts. Please wait a little and try again.");
  }

  const body = await readJson(req);
  const token = str(body.token);
  const password = str(body.password);
  const passwordConfirm = str(body.passwordConfirm);

  if (!token) return jsonError(400, "This reset link is invalid or has expired.");
  if (password.length < 8) return jsonError(400, "Password must be at least 8 characters.");
  if (password !== passwordConfirm) return jsonError(400, "The two passwords don’t match.");

  try {
    await confirmPasswordReset(token, password, passwordConfirm);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof PbError && e.status === 400) {
      if (e.data?.password) return jsonError(400, "Please choose a stronger password (at least 8 characters).");
      return jsonError(400, "This reset link is invalid or has expired. Request a new one.");
    }
    return mapError(e);
  }
}
