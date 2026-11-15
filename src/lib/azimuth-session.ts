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
 * Guard a mutating request: the request must come from our own origin and carry
 * a CSRF header matching the CSRF cookie. Returns true when the request is OK.
 */
export function checkCsrf(req: NextRequest): boolean {
  const cookie = req.cookies.get(CSRF_COOKIE)?.value;
  const header = req.headers.get(CSRF_HEADER);
  if (!cookie || !header || cookie !== header) return false;

  // Origin check (defence in depth; SameSite=Strict already blocks cross-site).
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.nextUrl.host) return false;
    } catch {
      return false;
    }
  }
  return true;
}
