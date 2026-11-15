import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { confirmVerification, PbError } from "@/lib/azimuth-pb";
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
  if (!rateLimit(clientKey(req, "az-verify"), 10, 15 * 60_000)) {
    return jsonError(429, "Too many attempts. Please wait a little and try again.");
  }

  const token = str((await readJson(req)).token);
  if (!token) return jsonError(400, "This verification link is invalid or has expired.");

  try {
    await confirmVerification(token);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof PbError && e.status === 400) {
      return jsonError(400, "This verification link is invalid or has expired. Request a new one from the app.");
    }
    return mapError(e);
  }
}
