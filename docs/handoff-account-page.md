# Handoff — Azimuth account page (export + deletion) on madstone.dev

For the session building `/azimuth/account` (login → export → delete) on **madstone.dev**
(`madstonedev-site`). Read straight from the current Azimuth app repo
(`azimuth-compass`, branch `feature/explorer`, tip `fffc346`). **No app code was changed.**

Backend: self-hosted PocketBase at **`https://azimuthpb.madstone.dev`** (PB 0.23+; app SDK
`pocketbase ^0.28.2`, so the `@request.body` rule token applies). The page acts with the
**signed-in user's own token** — no superuser/admin secret on the site.

## 0. Build decisions (from Richard)

- **User-token model.** Server routes act with the user's own PocketBase token. No admin secret.
- **One env var only: `AZIMUTH_PB_URL`** (server-only) = `https://azimuthpb.madstone.dev`.
- **The site does NOT delete the RevenueCat customer.** A **PocketBase hook**
  (`onRecordAfterDeleteSuccess` on `users`) deletes the RevenueCat customer and sends the
  post-deletion confirmation email. The web delete route only deletes waypoints + the user.
- **PocketBase backups are kept 7 days** — the public copy says "removed from backups within 7 days".

---

## 1. Auth collection + JSON export fields

**Collection: `users`** — PocketBase default **auth** collection (Identity/Password). No custom
profile fields; the app reads only `id` and `email` (`src/auth.ts`).

JSON export — safe/useful standard auth system fields from the user's own `view`:

| Field | Include | Notes |
|---|---|---|
| `id` | yes | 15-char PB record id. Also the RevenueCat App User ID (§6). |
| `email` | yes | Account email. |
| `verified` | yes | Email-verification flag. |
| `emailVisibility` | optional | Usually `false`. |
| `created` / `updated` | yes | System timestamps. |
| `password` / `tokenKey` | **never** | Secret; PB never returns them anyway. |

## 2. `waypoints` collection — every field

**Collection: `waypoints`** (base). Cloud copy of a user's waypoints for cross-device sync.
Local store is source of truth; `updatedAt` drives last-write-wins. Free accounts sync up to 3,
Explorer unlimited (enforced by the app, not these rules).

| Field | Type | Required | Notes |
|---|---|---|---|
| `owner` | relation → `users` | yes | **user relation field**; `maxSelect 1`, **cascadeDelete ON**. |
| `clientId` | text | yes | `max 64`. App's local `Waypoint.id`; stable across syncs. Unique per owner. |
| `name` | text | yes | `max 100`. |
| `lat` | number | yes | `-90..90`. |
| `lon` | number | yes | `-180..180`. |
| `updatedAt` | number | yes | epoch **ms**, app-controlled (LWW key). |
| `sight` | **json** | **no** | **Added in the audit fixes** (migration `server/pb_migrations/1763200000_waypoints_add_sight.js`). Max 2000 bytes. Sighted waypoints only. Shape below. |
| `id` / `created` / `updated` | system | auto | PB system fields. |

Unique index: `CREATE UNIQUE INDEX idx_waypoints_owner_client ON waypoints (owner, clientId)`.

`sight` JSON shape (from `src/waypoints.ts` `SightInfo` / README):
```json
{ "source": "sighted", "originLat": -27.4391, "originLon": 152.9478,
  "originAccuracy": 6, "bearingTrue": 251.3, "bearingMag": 245.0, "distance": 350 }
```

**How deletions sync (point of truth for the web delete):** deletes are **hard deletes of the
row**. There is **no server-side `deleted`/tombstone column** — nothing on the server marks a
deleted row. Tombstones are **client-side only**: a device keeps a local tombstone until it
confirms the server row is gone, and `syncedTo` records which account's server is known to hold a
row so other devices delete their copy instead of re-uploading it (`src/utils/syncPlan.ts`,
`src/sync.ts`). So the web page deletes by **removing the rows outright** — there is no flag to set.

## 3. Other per-user collections; trails

**Only two collections exist: `users` and `waypoints`.** No settings/bearings/history collection.
**Backtrack trails and imported GPX trails are device-only** — they live in the app's file store /
AsyncStorage (`src/backtrack.ts`, `src/utils/trail.ts`, `src/fileStore.ts`) and are **never sent
to PocketBase**. Only waypoints sync. The public page should say trails stay on the phone.

## 4. Cascade delete + explicit deletion

- **Cascade: ON, per the repo** — `server/waypoints.schema.json` (`"cascadeDelete": true`) and
  `server/README.md` ("cascade delete ON").
- **The app deletes waypoints explicitly before the user** (`src/auth.ts` `deleteAccount`,
  README "Account deletion"): fresh login (`authRefresh`, re-password if needed) → delete every
  `waypoints` row one by one with the user's token → verify none remain (abort if any can't be
  deleted, so no orphaned location data) → delete the user. Cascade is only a backstop.
- **The web delete route should do the same:** delete the user's waypoints explicitly, confirm
  zero remain, then delete the user record.
- *Caveat:* cascade can only be verified by a superuser in the Admin UI — can't be confirmed from
  the repo. The explicit delete makes the page correct regardless.

## 5. API rules (from the repo)

**`users`:** Create = public (empty) · List = locked · View/Update/Delete = `id = @request.auth.id`.

**`waypoints`** (verbatim from `waypoints.schema.json`):
- List / View / Update / Delete: `@request.auth.id != "" && owner = @request.auth.id`
- Create: `@request.auth.id != "" && @request.body.owner = @request.auth.id`

So a signed-in user can, with their **own** token: `getFullList()` their waypoints (export),
`delete(id)` each waypoint, and `delete(id)` their own user record. No admin token needed.

## 6. RevenueCat

- **App User ID = the PocketBase `users` record `id`** (not email). `src/auth.ts` header + wiring
  in `App.tsx` (`setPurchasesUser(auth.user?.id ?? null)`).
- **`logIn` is called in `src/iap.ts`**: `await Purchases.logIn(want)` where `want` is the account
  id (`setPurchasesUser` / the entitlement reconcile effect).
- **Entitlement ID: `explorer_lifetime`** (`src/config.ts`: `RC_ENTITLEMENT = 'explorer_lifetime'`,
  `RC_PRODUCT_LIFETIME = 'explorer_lifetime'`).
- The **site does not touch RevenueCat** (decision §0). The PocketBase `users`
  `onRecordAfterDeleteSuccess` hook deletes the customer whose App User ID == the user's `id`.

## 7. GPX exporter — from `src/utils/gpx.ts` (copy, exporter part)

Namespace: **`AZIMUTH_NS = 'https://madstone.dev/azimuth/gpx/1'`**, declared as `xmlns:azimuth`.
GPX 1.1, `creator="Azimuth"`. The web export is **waypoints only** (tracks are device-only, §3),
but keep the exact format so files match the app. The server has `name`, `lat`, `lon`,
`updatedAt` (→ `<time>`), and `sight` (→ `<azimuth:sight>`); there is no elevation/desc on the
server, so those are simply omitted.

```ts
export const AZIMUTH_NS = 'https://madstone.dev/azimuth/gpx/1';
const GPX_NS = 'http://www.topografix.com/GPX/1/1';

export interface GpxSight {
  originLat: number; originLon: number; originAccuracy: number | null;
  bearingTrue: number; bearingMag: number | null; distance: number;
}
export interface GpxWaypoint {
  name: string; lat: number; lon: number;
  time?: number; desc?: string; ele?: number; sight?: GpxSight;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]!);
// eslint-disable-next-line no-control-regex
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '');
const text = (s: string) => esc(clean(s));
const num = (n: number, dp: number) => String(parseFloat(n.toFixed(dp)));
const iso = (ms: number) => new Date(ms).toISOString();

function wptXml(w: GpxWaypoint): string {
  const parts = [`  <wpt lat="${num(w.lat, 7)}" lon="${num(w.lon, 7)}">`];
  if (w.ele != null && Number.isFinite(w.ele)) parts.push(`    <ele>${num(w.ele, 1)}</ele>`);
  if (w.time != null && Number.isFinite(w.time)) parts.push(`    <time>${iso(w.time)}</time>`);
  parts.push(`    <name>${text(w.name)}</name>`);
  if (w.desc) parts.push(`    <desc>${text(w.desc)}</desc>`);
  if (w.sight) {
    const s = w.sight;
    const attrs = [
      `originLat="${num(s.originLat, 7)}"`,
      `originLon="${num(s.originLon, 7)}"`,
      s.originAccuracy != null ? `originAccuracy="${num(s.originAccuracy, 1)}"` : '',
      `bearingTrue="${num(s.bearingTrue, 2)}"`,
      s.bearingMag != null ? `bearingMag="${num(s.bearingMag, 2)}"` : '',
      `distance="${num(s.distance, 1)}"`,
    ].filter(Boolean).join(' ');
    parts.push(`    <extensions><azimuth:sight ${attrs}/></extensions>`);
  }
  parts.push('  </wpt>');
  return parts.join('\n');
}

export function buildGpx(doc: { name?: string; waypoints?: GpxWaypoint[]; time?: number }): string {
  const head = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<gpx version="1.1" creator="Azimuth" xmlns="${GPX_NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:azimuth="${AZIMUTH_NS}" xsi:schemaLocation="${GPX_NS} http://www.topografix.com/GPX/1/1/gpx.xsd">`,
    '  <metadata>',
    ...(doc.name ? [`    <name>${text(doc.name)}</name>`] : []),
    `    <time>${iso(doc.time ?? Date.now())}</time>`,
    '  </metadata>',
  ];
  return [...head, ...(doc.waypoints ?? []).map(wptXml), '</gpx>', ''].join('\n');
}

export function gpxFileName(name: string, fallback = 'Azimuth'): string {
  const base = clean(name)
    .replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim()
    .replace(/^\.+/, '').slice(0, 80).trim();
  return `${base || fallback}.gpx`;
}
```

Mapping a `waypoints` row → `GpxWaypoint`: `{ name, lat, lon, time: updatedAt, sight: row.sight
? { originLat, originLon, originAccuracy: originAccuracy ?? null, bearingTrue, bearingMag:
bearingMag ?? null, distance } : undefined }`.

## 8. Email templates + hooks in `server/`

- **Branded email templates: `server/email-templates/`** — five files: `verification.html`,
  `password-reset.html`, `email-change.html`, `otp.html`, `login-alert.html` (installed by pasting
  into the PB Admin UI; see `server/README.md`). `login-alert.html` already links to
  `https://madstone.dev/azimuth/account`.
- **Hook files: none yet.** `server/` has no `pb_hooks/` directory. The only server JS is
  `server/pb_migrations/1763200000_waypoints_add_sight.js` (the `sight` field migration). The
  `onRecordAfterDeleteSuccess` deletion hook (RevenueCat delete + confirmation email) is a **TODO**
  — it must be written and dropped into the live server's `pb_hooks/`, and needs the RevenueCat
  **secret** in PocketBase's own environment (not the site).

**Sources:** `azimuth-compass` @ `fffc346` — `server/README.md`, `server/waypoints.schema.json`,
`server/pb_migrations/1763200000_waypoints_add_sight.js`, `server/email-templates/`,
`src/config.ts`, `src/auth.ts`, `src/waypoints.ts`, `src/sync.ts`, `src/utils/syncPlan.ts`,
`src/iap.ts`, `src/utils/gpx.ts`, `App.tsx`.
