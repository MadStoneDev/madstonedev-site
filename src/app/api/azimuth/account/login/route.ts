import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { authWithPassword, PbError } from "@/lib/azimuth-pb";
import { badOrigin, jsonError, mapError, readJson, str } from "@/lib/azimuth-api";
import { newCsrfToken, setSession } from "@/lib/azimuth-session";
import { clientKey, rateLimit, EMAIL_RE } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const bad = badOrigin(req, "az-login");
  if (bad) return bad;
  if (!rateLimit(clientKey(req, "az-login"), 8, 15 * 60_000)) {
    return jsonError(429, "Too many attempts. Please wait a little and try again.");
  }

  const body = await readJson(req);
  const email = str(body.email).trim();
  const password = str(body.password);
  if (!EMAIL_RE.test(email) || !password) {
    return jsonError(400, "Incorrect email or password.");
  }

  try {
    const { token, record } = await authWithPassword(email, password);
    const csrf = newCsrfToken();
    const res = NextResponse.json({
      email: record.email,
      created: record.created,
    });
    setSession(res, token, csrf);
    return res;
  } catch (e) {
    // Never reveal whether it was the email or the password.
    if (e instanceof PbError && (e.status === 400 || e.status === 403 || e.status === 404)) {
      return jsonError(400, "Incorrect email or password.");
    }
    return mapError(e);
  }
}
