/*
 * Session + CSRF helpers for the Azimuth account routes (server-only).
 *
 * The signed-in user's PocketBase token lives in an httpOnly, secure,
 * SameSite=Strict cookie, so it is never readable by JavaScript and never sent
 * on cross-site requests. A separate, readable CSRF cookie is echoed back in a
 * header on every mutating request (double-submit), and the Origin header is
 * checked too. No token is ever put in a URL or logged.
 */

import { randomBytes } from "crypto";
import type { NextRequest } from "next/server";
import type { NextResponse } from "next/server";

export const SESSION_COOKIE = "az_session";
export const CSRF_COOKIE = "az_csrf";
export const CSRF_HEADER = "x-csrf-token";

const isProd = process.env.NODE_ENV === "production";
/** PocketBase tokens last ~2 weeks by default; keep the cookie a touch shorter. */
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export function newCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

/** Write the session + CSRF cookies onto a response after a successful login. */
export function setSession(
  res: NextResponse,
  token: string,
  csrf: string,
): void {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: MAX_AGE,
  });
  res.cookies.set(CSRF_COOKIE, csrf, {
    httpOnly: false,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: MAX_AGE,
  });
}

/** Clear both cookies (logout / after deletion). */
export function clearSession(res: NextResponse): void {
  for (const name of [SESSION_COOKIE, CSRF_COOKIE]) {
    res.cookies.set(name, "", {
      httpOnly: name === SESSION_COOKIE,
      secure: isProd,
      sameSite: "strict",
      path: "/",
      maxAge: 0,
    });
  }
}

export function getSessionToken(req: NextRequest): string | null {
  return req.cookies.get(SESSION_COOKIE)?.value ?? null;
}

/**
 * The set of hostnames we accept as our own public origin.
 *
 * Behind Coolify's reverse proxy the request Next.js sees is the internal one,
 * so `req.nextUrl.host` is not reliably the public host (it can be an internal
 * container host). The browser's Origin header carries the real public host
 * (e.g. `madstone.dev`), and the proxy forwards the public host in
 * `x-forwarded-host` / `Host`. We build the allow-list from those, and accept
 * both the apex and the `www.` form so the site can serve either. An optional
 * `AZIMUTH_SITE_ORIGIN` env var (comma-separated origins or hosts) can add more.
 */
function publicHosts(req: NextRequest): Set<string> {
  const hosts = new Set<string>();
  const add = (raw: string | null | undefined) => {
    if (!raw) return;
    const host = raw.split(",")[0].trim().toLowerCase();
    if (!host) return;
    hosts.add(host);
    hosts.add(host.startsWith("www.") ? host.slice(4) : "www." + host);
  };
  add(req.headers.get("x-forwarded-host"));
  add(req.headers.get("host"));
  add(req.nextUrl.host);
  for (const part of (process.env.AZIMUTH_SITE_ORIGIN ?? "").split(",")) {
    const p = part.trim();
    if (!p) continue;
    try {
      add(new URL(p).host);
    } catch {
      add(p);
    }
  }
  return hosts;
}

/** True when the request's Origin is one of our public hosts (or is absent). */
export function originAllowed(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser / same-origin fetch may omit Origin
  try {
    return publicHosts(req).has(new URL(origin).host.toLowerCase());
  } catch {
    return false;
  }
}

/** Non-secret request-origin fields for a diagnostic log line (no tokens). */
export function originDebug(req: NextRequest): Record<string, string | null> {
  return {
    origin: req.headers.get("origin"),
    xForwardedHost: req.headers.get("x-forwarded-host"),
    host: req.headers.get("host"),
    nextUrlHost: req.nextUrl.host,
  };
}

/**
 * Guard a mutating request on a logged-in session: it must come from our own
 * origin and carry a CSRF header matching the CSRF cookie (double-submit).
 * Returns null when OK, or a short reason code naming the failed check (for
 * logging — never a token value).
 */
export function checkCsrf(req: NextRequest): string | null {
  const cookie = req.cookies.get(CSRF_COOKIE)?.value;
  const header = req.headers.get(CSRF_HEADER);
  if (!cookie) return "csrf-cookie-missing";
  if (!header) return "csrf-header-missing";
  if (cookie !== header) return "csrf-mismatch";
  if (!originAllowed(req)) return "origin-mismatch";
  return null;
}
