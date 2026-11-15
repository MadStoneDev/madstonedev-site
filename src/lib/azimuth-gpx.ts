/*
 * GPX 1.1 exporter for Azimuth waypoints, copied from the app
 * (azimuth-compass/src/utils/gpx.ts) so web exports match the app's format
 * exactly, including the Azimuth extensions namespace. Export side only — the
 * web page only ever exports the waypoints held on the server (tracks/trails
 * are device-only and never reach PocketBase).
 */

export const AZIMUTH_NS = "https://madstone.dev/azimuth/gpx/1";
const GPX_NS = "http://www.topografix.com/GPX/1/1";

export interface GpxSight {
  originLat: number;
  originLon: number;
  originAccuracy: number | null;
  bearingTrue: number;
  bearingMag: number | null;
  distance: number;
}

export interface GpxWaypoint {
  name: string;
  lat: number;
  lon: number;
  /** ms since epoch, if known. */
  time?: number;
  desc?: string;
  ele?: number;
  sight?: GpxSight;
}

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[
        ch
      ]!,
  );
// Strip characters XML 1.0 forbids (control chars other than tab/CR/LF).
// eslint-disable-next-line no-control-regex
const clean = (s: string) =>
  s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "");
const text = (s: string) => esc(clean(s));
const num = (n: number, dp: number) => String(parseFloat(n.toFixed(dp)));
const iso = (ms: number) => new Date(ms).toISOString();

function wptXml(w: GpxWaypoint): string {
  const parts = [`  <wpt lat="${num(w.lat, 7)}" lon="${num(w.lon, 7)}">`];
  if (w.ele != null && Number.isFinite(w.ele))
    parts.push(`    <ele>${num(w.ele, 1)}</ele>`);
  if (w.time != null && Number.isFinite(w.time))
    parts.push(`    <time>${iso(w.time)}</time>`);
  parts.push(`    <name>${text(w.name)}</name>`);
  if (w.desc) parts.push(`    <desc>${text(w.desc)}</desc>`);
  if (w.sight) {
    const s = w.sight;
    const attrs = [
      `originLat="${num(s.originLat, 7)}"`,
      `originLon="${num(s.originLon, 7)}"`,
      s.originAccuracy != null
        ? `originAccuracy="${num(s.originAccuracy, 1)}"`
        : "",
      `bearingTrue="${num(s.bearingTrue, 2)}"`,
      s.bearingMag != null ? `bearingMag="${num(s.bearingMag, 2)}"` : "",
      `distance="${num(s.distance, 1)}"`,
    ]
      .filter(Boolean)
      .join(" ");
    parts.push(`    <extensions><azimuth:sight ${attrs}/></extensions>`);
  }
  parts.push("  </wpt>");
  return parts.join("\n");
}

/** A complete GPX 1.1 document of waypoints. */
export function buildGpx(doc: {
  name?: string;
  waypoints?: GpxWaypoint[];
  time?: number;
}): string {
  const head = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<gpx version="1.1" creator="Azimuth" xmlns="${GPX_NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:azimuth="${AZIMUTH_NS}" xsi:schemaLocation="${GPX_NS} http://www.topografix.com/GPX/1/1/gpx.xsd">`,
    "  <metadata>",
    ...(doc.name ? [`    <name>${text(doc.name)}</name>`] : []),
    `    <time>${iso(doc.time ?? Date.now())}</time>`,
    "  </metadata>",
  ];
  return [...head, ...(doc.waypoints ?? []).map(wptXml), "</gpx>", ""].join(
    "\n",
  );
}

/** A safe file name, e.g. "my-waypoints.gpx". */
export function gpxFileName(name: string, fallback = "Azimuth"): string {
  const base = clean(name)
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .slice(0, 80)
    .trim();
  return `${base || fallback}.gpx`;
}
