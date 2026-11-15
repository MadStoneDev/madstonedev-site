import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import {
  authRefresh,
  authWithPassword,
  deleteUser,
  deleteWaypoint,
  listWaypoints,
  PbError,
} from "@/lib/azimuth-pb";
import { guard, jsonError, mapError, readJson, str } from "@/lib/azimuth-api";
import { clearSession, getSessionToken } from "@/lib/azimuth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const blocked = guard(req, "az-delete", 6, 15 * 60_000);
  if (blocked) return blocked;

  const token = getSessionToken(req);
  if (!token) return jsonError(401, "Not signed in.");

  const body = await readJson(req);
  const password = str(body.password);
  const confirm = str(body.confirm);
  if (confirm !== "DELETE") {
    return jsonError(400, "Type DELETE to confirm.");
  }
  if (!password) {
    return jsonError(400, "Enter your password to confirm.");
  }

  // 1) Establish who is signed in (and that the session is still valid).
  let email: string;
  let userId: string;
  try {
    const { record } = await authRefresh(token);
    email = record.email;
    userId = record.id;
  } catch {
    const res = jsonError(401, "Session expired. Please sign in again.");
    clearSession(res);
    return res;
  }

  // 2) Re-check the password by authenticating fresh. Use that token for deletes.
  let freshToken: string;
  try {
    const auth = await authWithPassword(email, password);
    freshToken = auth.token;
  } catch (e) {
    if (e instanceof PbError && (e.status === 400 || e.status === 403 || e.status === 404)) {
      return jsonError(400, "Incorrect password.");
    }
    return mapError(e);
  }

  // 3) Delete every waypoint explicitly, then confirm none remain. If any can't
  //    be removed, STOP — the account is not deleted, so no location data is
  //    left orphaned against a deleted user.
  try {
    const rows = await listWaypoints(freshToken);
    for (const w of rows) {
      await deleteWaypoint(freshToken, w.id);
    }
    const left = await listWaypoints(freshToken);
    if (left.length > 0) {
      return jsonError(502, "Some waypoints couldn’t be removed, so your account was not deleted. Please try again.");
    }
  } catch {
    return jsonError(502, "Some waypoints couldn’t be removed, so your account was not deleted. Please try again.");
  }

  // 4) Delete the user record. A PocketBase hook then deletes the RevenueCat
  //    customer and sends the confirmation email — the site does neither.
  try {
    await deleteUser(freshToken, userId);
  } catch (e) {
    return mapError(e);
  }

  const res = NextResponse.json({ ok: true });
  clearSession(res);
  return res;
}
