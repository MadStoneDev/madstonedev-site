/*
 * Server-only PocketBase client for the Azimuth account page.
 *
 * Talks to the self-hosted PocketBase (AZIMUTH_PB_URL) over its REST API using
 * the SIGNED-IN USER'S OWN token — there is no admin/superuser credential on
 * this site. Everything here runs in route handlers only; never import it into
 * a client component (it reads a server env var and handles the auth token).
 *
 * Deliberately uses fetch rather than the pocketbase SDK: all calls are simple,
 * server-side REST, so this keeps the one-env-var, no-new-dependency footprint.
 */

export class PbConfigError extends Error {
  constructor() {
    super("AZIMUTH_PB_URL is not set");
    this.name = "PbConfigError";
  }
}

/** A PocketBase API error with the HTTP status and (optional) field data. */
export class PbError extends Error {
  status: number;
  data: Record<string, { code?: string; message?: string }>;
  constructor(
    status: number,
    message: string,
    data: Record<string, { code?: string; message?: string }> = {},
  ) {
    super(message);
    this.name = "PbError";
    this.status = status;
    this.data = data;
  }
}

export interface UserRecord {
  id: string;
  email: string;
  verified: boolean;
  emailVisibility?: boolean;
  created: string;
  updated: string;
}

export interface WaypointRow {
  id: string;
  clientId: string;
  name: string;
  lat: number;
  lon: number;
  updatedAt: number;
  sight?: unknown;
  created: string;
  updated: string;
}

function base(): string {
  const url = process.env.AZIMUTH_PB_URL;
  if (!url) throw new PbConfigError();
  return url.replace(/\/+$/, "");
}

/** One REST call. Throws PbError on a non-2xx response. */
async function call<T>(
  path: string,
  opts: { method?: string; token?: string; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.token) headers["Authorization"] = `Bearer ${opts.token}`;

  let res: Response;
  try {
    res = await fetch(`${base()}${path}`, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: "no-store",
    });
  } catch {
    // Network/DNS/timeout — PocketBase is on a different server over the public net.
    throw new PbError(0, "Can’t reach the server. Please try again.");
  }

  if (res.status === 204) return undefined as T;

  let json: unknown = null;
  const raw = await res.text();
  if (raw) {
    try {
      json = JSON.parse(raw);
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const b = (json ?? {}) as {
      message?: string;
      data?: Record<string, { code?: string; message?: string }>;
    };
    throw new PbError(res.status, b.message || "Request failed", b.data ?? {});
  }
  return (json ?? undefined) as T;
}

interface AuthResponse {
  token: string;
  record: UserRecord;
}

/** Sign in with email + password. */
export function authWithPassword(
  email: string,
  password: string,
): Promise<AuthResponse> {
  return call<AuthResponse>("/api/collections/users/auth-with-password", {
    method: "POST",
    body: { identity: email, password },
  });
}

/** Validate a token and return a fresh one plus the current record. */
export function authRefresh(token: string): Promise<AuthResponse> {
  return call<AuthResponse>("/api/collections/users/auth-refresh", {
    method: "POST",
    token,
  });
}

/** Ask PocketBase to email a reset link. Never reveals whether the email exists. */
export function requestPasswordReset(email: string): Promise<void> {
  return call<void>("/api/collections/users/request-password-reset", {
    method: "POST",
    body: { email },
  });
}

/** Set a new password from a reset token. */
export function confirmPasswordReset(
  token: string,
  password: string,
  passwordConfirm: string,
): Promise<void> {
  return call<void>("/api/collections/users/confirm-password-reset", {
    method: "POST",
    body: { token, password, passwordConfirm },
  });
}

/** Confirm an email-verification token. */
export function confirmVerification(token: string): Promise<void> {
  return call<void>("/api/collections/users/confirm-verification", {
    method: "POST",
    body: { token },
  });
}

/** Confirm an email-change token (needs the account password). */
export function confirmEmailChange(
  token: string,
  password: string,
): Promise<void> {
  return call<void>("/api/collections/users/confirm-email-change", {
    method: "POST",
    body: { token, password },
  });
}

/** Every waypoint the signed-in user owns (owner-scoped by PocketBase rules). */
export async function listWaypoints(token: string): Promise<WaypointRow[]> {
  const all: WaypointRow[] = [];
  let page = 1;
  // Paginate defensively; a user won't have many, but don't assume.
  for (;;) {
    const res = await call<{
      items: WaypointRow[];
      page: number;
      totalPages: number;
    }>(
      `/api/collections/waypoints/records?perPage=500&page=${page}&sort=-updatedAt`,
      { token },
    );
    all.push(...(res.items ?? []));
    if (!res.totalPages || page >= res.totalPages) break;
    page += 1;
  }
  return all;
}

/** Delete one waypoint row by its PocketBase id. */
export function deleteWaypoint(token: string, id: string): Promise<void> {
  return call<void>(`/api/collections/waypoints/records/${id}`, {
    method: "DELETE",
    token,
  });
}

/** Delete the user's own account record. */
export function deleteUser(token: string, id: string): Promise<void> {
  return call<void>(`/api/collections/users/records/${id}`, {
    method: "DELETE",
    token,
  });
}
