import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { authRefresh, listWaypoints } from "@/lib/azimuth-pb";
import {
  CSRF_COOKIE,
  clearSession,
  getSessionToken,
  newCsrfToken,
  setSession,
} from "@/lib/azimuth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Current account + its synced waypoints. 401 when not signed in. */
export async function GET(req: NextRequest) {
  const token = getSessionToken(req);
  if (!token) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  try {
    const { token: fresh, record } = await authRefresh(token);
    const rows = await listWaypoints(fresh);

    const res = NextResponse.json({
      account: {
        email: record.email,
        verified: record.verified,
        created: record.created,
      },
      waypoints: rows.map((w) => ({
        name: w.name,
        lat: w.lat,
        lon: w.lon,
        updatedAt: w.updatedAt,
        sighted: w.sight != null,
      })),
      count: rows.length,
    });

    // Roll the session token forward; keep the existing CSRF token.
    const csrf = req.cookies.get(CSRF_COOKIE)?.value ?? newCsrfToken();
    setSession(res, fresh, csrf);
    return res;
  } catch {
    // Invalid/expired token → sign out cleanly.
    const res = NextResponse.json({ error: "Session expired." }, { status: 401 });
    clearSession(res);
    return res;
  }
}
