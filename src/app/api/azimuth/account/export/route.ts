import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { authRefresh, listWaypoints, type WaypointRow } from "@/lib/azimuth-pb";
import { buildGpx, gpxFileName, type GpxSight } from "@/lib/azimuth-gpx";
import { getSessionToken } from "@/lib/azimuth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function toSight(raw: unknown): GpxSight | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const s = raw as Record<string, unknown>;
  const n = (k: string): number | undefined =>
    typeof s[k] === "number" && Number.isFinite(s[k]) ? (s[k] as number) : undefined;
  const originLat = n("originLat");
  const originLon = n("originLon");
  const bearingTrue = n("bearingTrue");
  const distance = n("distance");
  if (originLat == null || originLon == null || bearingTrue == null || distance == null) {
    return undefined;
  }
  return {
    originLat,
    originLon,
    originAccuracy: n("originAccuracy") ?? null,
    bearingTrue,
    bearingMag: n("bearingMag") ?? null,
    distance,
  };
}

export async function GET(req: NextRequest) {
  const token = getSessionToken(req);
  if (!token) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const format = req.nextUrl.searchParams.get("format") === "gpx" ? "gpx" : "json";

  let record;
  let rows: WaypointRow[];
  try {
    const refreshed = await authRefresh(token);
    record = refreshed.record;
    rows = await listWaypoints(refreshed.token);
  } catch {
    return NextResponse.json({ error: "Session expired." }, { status: 401 });
  }

  if (format === "gpx") {
    const gpx = buildGpx({
      name: "Azimuth waypoints",
      waypoints: rows.map((w) => ({
        name: w.name,
        lat: w.lat,
        lon: w.lon,
        time: w.updatedAt,
        sight: toSight(w.sight),
      })),
    });
    return new NextResponse(gpx, {
      status: 200,
      headers: {
        "Content-Type": "application/gpx+xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="${gpxFileName("azimuth-waypoints")}"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    account: {
      email: record.email,
      verified: record.verified,
      created: record.created,
      updated: record.updated,
    },
    waypoints: rows.map((w) => ({
      clientId: w.clientId,
      name: w.name,
      lat: w.lat,
      lon: w.lon,
      updatedAt: w.updatedAt,
      sight: w.sight ?? null,
      created: w.created,
      updated: w.updated,
    })),
  };
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="azimuth-account-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
