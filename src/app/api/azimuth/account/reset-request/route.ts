import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { requestPasswordReset } from "@/lib/azimuth-pb";
import { jsonError, readJson, str } from "@/lib/azimuth-api";
import { clientKey, rateLimit, EMAIL_RE } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GENERIC = {
  ok: true,
  message:
    "If that email has an Azimuth account, a reset link is on its way. Check your inbox.",
};

export async function POST(req: NextRequest) {
  // Origin check (no session yet, so no CSRF token to check here).
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.nextUrl.host) return jsonError(403, "Invalid request.");
    } catch {
      return jsonError(403, "Invalid request.");
    }
  }
  if (!rateLimit(clientKey(req, "az-reset"), 4, 15 * 60_000)) {
    return jsonError(429, "Too many attempts. Please wait a little and try again.");
  }

  const email = str((await readJson(req)).email).trim();
  // Always answer the same way — never reveal whether the address is registered.
  if (EMAIL_RE.test(email)) {
    try {
      await requestPasswordReset(email);
    } catch {
      /* swallow: the response must not depend on whether the email exists */
    }
  }
  return NextResponse.json(GENERIC);
}
