# Handoff — Azimuth account page (export + deletion) on madstone.dev

For the session building `/azimuth/account` (login → export data → delete account) on
**madstone.dev**. Everything below is read straight from the Azimuth app repo
(`azimuth-compass/`) — its `server/` folder, `README.md`, and `src/`. **No app code was
changed to produce this note.**

Two things in the original brief do **not** exist in the code; they are called out inline so
you don't build against them:
- There is **no `src/utils/gpx.ts`** and no GPX export code anywhere in the app (see §7).
- The `waypoints` collection has **no elevation, notes/description, "sight" JSON, or
  tombstone/deleted fields** (see §2). Deletes are hard deletes, not tombstones.

Backend is self-hosted PocketBase at **`https://azimuthpb.madstone.dev`** (PB 0.23+; the app
uses SDK `pocketbase ^0.28.2`, so the `@request.body` rule token applies). The app only ever
authenticates as a **regular user** (email/password) and reads/writes its own rows via
owner-scoped API rules. **No superuser credential ships in the app** — match that on the web
page: use the signed-in user's own token (the agreed model for this page).

---

## 0. Confirmed decisions + env (from Richard)

- **Auth model:** user-token only. The page proxies the signed-in user's own PocketBase session;
  **no admin/superuser secret on the madstone.dev server.**
- **Emails:** PocketBase sends them. SMTP is configured and working (password reset works today).
  The post-deletion confirmation goes through an **`onRecordAfterDeleteSuccess` hook on the
  `users` collection** — approved; write that hook as part of this work.
- **PocketBase JS SDK:** approved to add to the site (`pocketbase`).
- **Env vars** (set in Coolify, never in the repo):
  - `AZIMUTH_PB_URL` → `https://azimuthpb.madstone.dev`
  - `REVENUECAT_SECRET_KEY` → the RevenueCat v1 **secret** key (Richard sets the value in Coolify;
    server-side only, never `NEXT_PUBLIC_`).
- **Topology:** madstone.dev and PocketBase are **both on Coolify but on different servers**. So
  server-to-server calls from the Next.js routes go over the public network (`https://azimuthpb…`),
  not localhost/an internal hostname — factor that into CORS/allowed-origins and timeouts.

---

## 1. Auth collection + fields for JSON export

**Collection: `users`** — the PocketBase default **auth** collection (Identity/Password). No
custom profile fields have been added to it; the app reads only `id` and `email` from the
record (`src/auth.ts` → `readUser()`: `{ id: r.id, email: r.email }`).

Fields that are safe/useful to include in a JSON export (standard PB auth system fields,
returned by an authenticated `view` of the user's own record):

| Field             | Include? | Notes |
|-------------------|----------|-------|
| `id`              | yes      | 15-char PB record id. Also the RevenueCat App User ID (see §6). |
| `email`           | yes      | The account's email. |
| `verified`        | yes      | Email-verification flag (verification is optional for launch). |
| `emailVisibility` | optional | Usually `false`; low value but harmless. |
| `created`         | yes      | System timestamp. |
| `updated`         | yes      | System timestamp. |
| `password` / `tokenKey` | **never** | Secret auth material; PB never returns these over the API anyway. |

There are no name/avatar/profile fields to export — the account is just credentials + email.

---

## 2. `waypoints` collection — every field

**Collection: `waypoints`** (type **base**). Cloud copy of a user's waypoints for cross-device
sync (the paid "Explorer" feature). The app's local AsyncStorage store is the source of truth;
`updatedAt` drives last-write-wins. Source: `server/README.md`, `server/waypoints.schema.json`,
and `src/sync.ts`.

| Field       | Type                | Required | Constraints / meaning |
|-------------|---------------------|----------|-----------------------|
| `owner`     | relation → `users`  | yes      | **This is the user relation field** (name = `owner`). `maxSelect: 1`, **`cascadeDelete: true`**. |
| `clientId`  | text                | yes      | `max 64`. The app's local `Waypoint.id`; stable across syncs. Unique per owner. |
| `name`      | text                | yes      | `max 100`. |
| `lat`       | number              | yes      | `min -90, max 90`. |
| `lon`       | number              | yes      | `min -180, max 180`. |
| `updatedAt` | number              | yes      | Epoch **ms**, app-controlled. The LWW conflict key. |
| `id`        | text (system)       | auto     | PB record id. |
| `created`   | datetime (system)   | auto     | PB system. |
| `updated`   | datetime (system)   | auto     | PB system. |

Unique index: `CREATE UNIQUE INDEX idx_waypoints_owner_client ON waypoints (owner, clientId)`.

**Fields the brief asked about that do NOT exist:** there is no `elevation`/`ele`, no
`description`/`notes`, no `sight` (JSON) field, and **no tombstone/`deleted` field**. The sync
layer hard-deletes (`src/sync.ts` → `deleteRemote` removes the row; there are no audit/tombstone
columns). So a JSON export per waypoint is exactly: `{ id, clientId, name, lat, lon, updatedAt,
created, updated }`. A GPX export can only populate name + lat/lon (no `<ele>` — no elevation is
stored). See §7.

---

## 3. Other per-user collections; Backtrack trails

**There are only two collections on the server: `users` and `waypoints`.** `server/README.md`
documents exactly these two and nothing else. No settings, bearings, sightings, or history
collection exists server-side.

Everything else the app keeps is **device-only** in AsyncStorage and never reaches PocketBase:
- waypoints working copy (`azimuth.waypoints.v1`), settings, and session state
  (`azimuth.session.v1`: current mode, locked prismatic bearing, active waypoint id).

**"Backtrack trails":** there is **no Backtrack/trails feature in the codebase at all** —
no trail collection, no trail model, no trail sync. The word "trail" appears only as marketing
copy ("trailhead" as an example of a saved waypoint). So: nothing trail-shaped is sent to
PocketBase, because the feature doesn't exist. If the app later adds on-device trails, they'd be
AsyncStorage like everything else, deletable in the app — but today there is nothing to say about
them beyond "not on the server."

---

## 4. Does the `owner` relation cascade-delete?

**Yes, per the repo.** Both:
- `server/waypoints.schema.json`: `"owner"` field has `"cascadeDelete": true`.
- `server/README.md`: "`owner` … **cascade delete ON**", and the users-collection section says
  deleting a user removes their synced waypoints automatically.
- `src/auth.ts` `deleteAccount()` comment relies on it: *"the waypoints 'owner' relation uses
  cascade delete, so synced waypoints go with it."*

README marks this **Status: done on azimuthpb.madstone.dev**. Caveat: this is what the repo
declares; the live collection setting can't be verified from the repo. **Confirm on the live PB**
before trusting cascade — if for any reason it's off, the web page must delete the user's
`waypoints` rows explicitly before deleting the account. (With the user-token model, the owner
Delete rule in §5 allows that.)

---

## 5. Current API rules (from the repo)

**`users`** (from `server/README.md`):
- **Create:** public (empty rule) — anyone can self-register.
- **List:** locked (superuser only).
- **View:** `id = @request.auth.id`
- **Update:** `id = @request.auth.id`
- **Delete:** `id = @request.auth.id`  ← enables owner self-delete (what this page relies on).

**`waypoints`** (from `server/waypoints.schema.json`, verbatim):
- **List:**   `@request.auth.id != "" && owner = @request.auth.id`
- **View:**   `@request.auth.id != "" && owner = @request.auth.id`
- **Create:** `@request.auth.id != "" && @request.body.owner = @request.auth.id`
- **Update:** `@request.auth.id != "" && owner = @request.auth.id`
- **Delete:** `@request.auth.id != "" && owner = @request.auth.id`

Implication for the web page: a signed-in user can `getFullList()` their own waypoints (export),
`delete()` their own waypoints, and `delete(id)` their own user record — all with their **own**
token. No admin token needed. (`@request.body` is the PB 0.23+ token; older PB used
`@request.data`.)

---

## 6. RevenueCat App User ID

**It is the PocketBase `users` record `id`** — not the email, not a UUID.

- `src/auth.ts` header: *"The account id is also used as the RevenueCat app-user-id so the
  Explorer entitlement follows the user across devices/platforms."*
- Wiring — `App.tsx:135`:
  ```ts
  // Link the RevenueCat identity to the signed-in account (cross-device unlock).
  useEffect(() => {
    setPurchasesUser(auth.user?.id ?? null);
  }, [auth.user?.id]);
  ```
  `auth.user.id` is the PB record id (`src/auth.ts` `readUser()`).
- `logIn` is called in **`src/iap.ts:41–47`**:
  ```ts
  export async function setPurchasesUser(accountId: string | null): Promise<void> {
    if (!RC_CONFIGURED) return;
    configurePurchases();
    try {
      if (accountId) await Purchases.logIn(accountId);
      else await Purchases.logOut();
    } catch { /* ignore — entitlement reconciles on next fetch */ }
  }
  ```

So when deleting an account on the web, the RevenueCat customer to delete (via the RevenueCat
**secret** server API, server-side only) is the one whose **App User ID == the PocketBase user
`id`**. Entitlement is `explorer`; product `explorer_lifetime` (`src/config.ts`). Note:
RevenueCat keys in `src/config.ts` are currently empty (dev-unlock stub), so in the live app the
customer is only created once real keys + a purchase exist — deletion should treat "customer not
found" (404) as success.

---

## 7. GPX exporter — DOES NOT EXIST

There is **no `src/utils/gpx.ts`** and **no GPX code anywhere** in `azimuth-compass` (grepped
the whole repo for `gpx`, `<wpt`, `<trk`, `topografix`, `xmlns` — zero hits). The app has never
exported GPX; waypoints live in AsyncStorage and sync as PocketBase rows only. There is likewise
**no "Azimuth extensions namespace"** to match, because no GPX is emitted anywhere.

So the web page's GPX export must be **written from scratch**. The data you have per waypoint is
`name`, `lat`, `lon`, `updatedAt` (epoch ms) — and `created`/`updated`. **No elevation is
stored**, so `<ele>` can't be populated. A faithful minimal GPX 1.1 mapping of what exists:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Azimuth" xmlns="http://www.topografix.com/GPX/1/1">
  <wpt lat="{lat}" lon="{lon}">
    <name>{name, XML-escaped}</name>
    <time>{new Date(updatedAt).toISOString()}</time>
  </wpt>
  <!-- one <wpt> per waypoint -->
</gpx>
```

If you want a custom Azimuth extension (e.g. to round-trip `clientId`), define your own namespace
on the web side and document it — there's nothing in the app to stay compatible with. Keep JSON
as the lossless export (all fields) and GPX as the waypoints-only, interchange format.

---

## Quick checklist for the account page

- Public explanation **above** the login (app name *Azimuth*, developer *MadStoneDev*; what's
  deleted, what's kept, how long — PB backup retention is an ops fact to confirm with Richard,
  not in the repo). Reviewer must read it without logging in.
- Login via `pb.collection('users').authWithPassword(email, password)`; "Forgot password?" via
  `requestPasswordReset(email)` (PB reveals nothing about whether the email exists — matches the
  app's own handling in `src/auth.ts`). Email fallback for stuck users.
- Export: `pb.collection('waypoints').getFullList()` + the user record → JSON (everything) and
  GPX (waypoints). User token only.
- Delete: re-ask password, require typing `DELETE`; call the RevenueCat secret API server-side to
  delete the customer (App User ID = PB user id), then `pb.collection('users').delete(id)`
  (cascades waypoints — but confirm cascade is live, §4). Confirmation email: PocketBase-side
  (hook/mailer), per the agreed model.
- Say explicitly: purchase belongs to the App Store / Google Play account; deletion doesn't
  refund it; **Restore purchases** still works. Backtrack trails aren't stored server-side
  (and currently aren't a feature at all) — nothing to delete there.
- HTTPS only; set PocketBase allowed origins so only the madstone.dev page can call it from a
  browser.

**Sources:** `azimuth-compass/server/README.md`, `azimuth-compass/server/waypoints.schema.json`,
`azimuth-compass/src/auth.ts`, `src/sync.ts`, `src/waypoints.ts`, `src/session.ts`,
`src/config.ts`, `src/iap.ts`, `App.tsx`.
