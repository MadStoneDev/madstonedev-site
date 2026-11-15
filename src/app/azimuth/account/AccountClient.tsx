"use client";

import { useEffect, useState } from "react";

import { api } from "./client";
import {
  CARD,
  DANGER_BTN,
  GHOST_BTN,
  GOLD_BTN,
  INPUT,
  LABEL,
  Notice,
} from "./ui";

interface Account {
  email: string;
  verified: boolean;
  created: string;
}
interface Waypoint {
  name: string;
  lat: number;
  lon: number;
  updatedAt: number;
  sighted: boolean;
}

type View = "loading" | "signedout" | "dashboard" | "deleted";

function fmtDate(s: string): string {
  const t = Date.parse(s.replace(" ", "T"));
  if (!Number.isFinite(t)) return s;
  return new Date(t).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function AccountClient() {
  const [view, setView] = useState<View>("loading");
  const [account, setAccount] = useState<Account | null>(null);
  const [waypoints, setWaypoints] = useState<Waypoint[]>([]);

  async function loadSession(): Promise<boolean> {
    const r = await api<{ account: Account; waypoints: Waypoint[] }>(
      "/api/azimuth/account/me",
      { method: "GET" },
    );
    if (r.ok && r.data.account) {
      setAccount(r.data.account);
      setWaypoints(r.data.waypoints ?? []);
      setView("dashboard");
      return true;
    }
    setView("signedout");
    return false;
  }

  useEffect(() => {
    void loadSession();
  }, []);

  return (
    <div className="mt-12 border-t border-dark-line pt-10">
      {view === "loading" && (
        <p className="m-0 font-mono text-sm text-dark-muted-2">Loading…</p>
      )}
      {view === "signedout" && <SignedOut onSignedIn={loadSession} />}
      {view === "dashboard" && account && (
        <Dashboard
          account={account}
          waypoints={waypoints}
          onSignedOut={() => {
            setAccount(null);
            setWaypoints([]);
            setView("signedout");
          }}
          onDeleted={() => setView("deleted")}
        />
      )}
      {view === "deleted" && <Deleted />}
    </div>
  );
}

/* ── Signed out: login + forgot password ─────────────────────────────────── */

function SignedOut({ onSignedIn }: { onSignedIn: () => Promise<boolean> }) {
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await api<{ error?: string }>("/api/azimuth/account/login", {
      body: { email, password },
    });
    if (r.ok) {
      setPassword("");
      await onSignedIn();
    } else {
      setError(r.data.error ?? "Couldn’t sign in.");
      setBusy(false);
    }
  }

  async function submitForgot(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await api<{ message?: string; error?: string }>(
      "/api/azimuth/account/reset-request",
      { body: { email } },
    );
    setBusy(false);
    if (r.ok) setSent(r.data.message ?? "If that email has an account, a reset link is on its way.");
    else setError(r.data.error ?? "Something went wrong.");
  }

  return (
    <div className={CARD}>
      <h2 className="m-0 font-display text-2xl font-bold text-bg">
        {mode === "login" ? "Sign in" : "Reset your password"}
      </h2>
      <p className="m-0 mt-2 text-sm leading-relaxed text-dark-muted">
        {mode === "login"
          ? "Sign in to export your data or delete your account."
          : "We’ll email you a link to set a new password."}
      </p>

      {sent ? (
        <div className="mt-5">
          <Notice kind="success">{sent}</Notice>
          <button
            type="button"
            className={`${GHOST_BTN} mt-4`}
            onClick={() => {
              setSent(null);
              setMode("login");
            }}
          >
            Back to sign in
          </button>
        </div>
      ) : (
        <form
          onSubmit={mode === "login" ? submitLogin : submitForgot}
          className="mt-5 flex flex-col gap-4"
        >
          <div>
            <label className={LABEL} htmlFor="az-email">
              Email
            </label>
            <input
              id="az-email"
              className={INPUT}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {mode === "login" && (
            <div>
              <label className={LABEL} htmlFor="az-password">
                Password
              </label>
              <input
                id="az-password"
                className={INPUT}
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}

          {error && <Notice kind="error">{error}</Notice>}

          <div className="mt-1 flex flex-wrap items-center gap-4">
            <button type="submit" className={GOLD_BTN} disabled={busy}>
              {busy
                ? "Please wait…"
                : mode === "login"
                  ? "Sign in"
                  : "Email reset link"}
            </button>
            <button
              type="button"
              className="font-mono text-xs uppercase tracking-[0.12em] text-dark-muted-2 underline underline-offset-2 hover:text-bg"
              onClick={() => {
                setError(null);
                setMode(mode === "login" ? "forgot" : "login");
              }}
            >
              {mode === "login" ? "Forgot password?" : "Back to sign in"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/* ── Dashboard ───────────────────────────────────────────────────────────── */

function Dashboard({
  account,
  waypoints,
  onSignedOut,
  onDeleted,
}: {
  account: Account;
  waypoints: Waypoint[];
  onSignedOut: () => void;
  onDeleted: () => void;
}) {
  const [showDelete, setShowDelete] = useState(false);

  async function logout() {
    await api("/api/azimuth/account/logout", { csrf: true });
    onSignedOut();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="m-0 font-mono text-xs uppercase tracking-[0.12em] text-dark-muted-2">
              Signed in as
            </p>
            <p className="m-0 mt-1 font-mono text-base text-bg">
              {account.email}
            </p>
            <p className="m-0 mt-1 text-sm text-dark-muted">
              Account created {fmtDate(account.created)}
              {account.verified ? "" : " · email not verified"}
            </p>
          </div>
          <button type="button" className={GHOST_BTN} onClick={logout}>
            Sign out
          </button>
        </div>
      </div>

      <div className={CARD}>
        <h2 className="m-0 font-display text-xl font-bold text-bg">
          Synced waypoints{" "}
          <span className="font-mono text-base font-normal text-dark-muted-2">
            ({waypoints.length})
          </span>
        </h2>

        {waypoints.length === 0 ? (
          <p className="m-0 mt-3 text-sm text-dark-muted">
            No waypoints are synced to this account.
          </p>
        ) : (
          <ul className="m-0 mt-4 flex max-h-[340px] list-none flex-col gap-2 overflow-y-auto p-0">
            {waypoints.map((w, i) => (
              <li
                key={i}
                className="flex items-center justify-between gap-3 rounded-lg border border-dark-line bg-dark px-3 py-2"
              >
                <span className="truncate font-mono text-sm text-bg">
                  {w.name}
                  {w.sighted && (
                    <span className="ml-2 text-xs text-[#E5C158]">· sighted</span>
                  )}
                </span>
                <span className="shrink-0 font-mono text-xs text-dark-muted-2">
                  {w.lat.toFixed(5)}, {w.lon.toFixed(5)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <a className={GOLD_BTN} href="/api/azimuth/account/export?format=json">
            Export JSON
          </a>
          <a className={GHOST_BTN} href="/api/azimuth/account/export?format=gpx">
            Export GPX
          </a>
        </div>
        <p className="m-0 mt-3 font-mono text-xs text-dark-muted-2">
          JSON is everything on your account. GPX is your waypoints, in the
          app&apos;s format.
        </p>
      </div>

      <div className={`${CARD} border-[#E5484D]/40`}>
        <h2 className="m-0 font-display text-xl font-bold text-bg">
          Delete account
        </h2>
        <p className="m-0 mt-2 text-sm leading-relaxed text-dark-muted">
          Permanently deletes your account, email and all synced waypoints. This
          can&apos;t be undone. Your Explorer purchase isn&apos;t affected and
          can be restored.
        </p>
        <button
          type="button"
          className={`${DANGER_BTN} mt-5`}
          onClick={() => setShowDelete(true)}
        >
          Delete account
        </button>
      </div>

      {showDelete && (
        <DeleteModal
          onClose={() => setShowDelete(false)}
          onDeleted={onDeleted}
        />
      )}
    </div>
  );
}

/* ── Delete confirmation ─────────────────────────────────────────────────── */

function DeleteModal({
  onClose,
  onDeleted,
}: {
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = confirm === "DELETE" && password.length > 0 && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    const r = await api<{ error?: string }>("/api/azimuth/account/delete", {
      body: { password, confirm },
      csrf: true,
    });
    if (r.ok) {
      onDeleted();
    } else {
      setError(r.data.error ?? "Couldn’t delete your account.");
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="az-del-title"
    >
      <div className={`${CARD} w-full max-w-[460px]`}>
        <h2
          id="az-del-title"
          className="m-0 font-display text-xl font-bold text-bg"
        >
          Delete your account?
        </h2>
        <p className="m-0 mt-2 text-sm leading-relaxed text-dark-muted">
          This permanently removes your account, email and all synced
          waypoints. It can&apos;t be undone.
        </p>

        <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
          <div>
            <label className={LABEL} htmlFor="az-del-pw">
              Your password
            </label>
            <input
              id="az-del-pw"
              className={INPUT}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL} htmlFor="az-del-confirm">
              Type DELETE to confirm
            </label>
            <input
              id="az-del-confirm"
              className={INPUT}
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="DELETE"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>

          {error && <Notice kind="error">{error}</Notice>}

          <div className="mt-1 flex flex-wrap gap-3">
            <button type="submit" className={DANGER_BTN} disabled={!ready}>
              {busy ? "Deleting…" : "Permanently delete"}
            </button>
            <button
              type="button"
              className={GHOST_BTN}
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Deleted ─────────────────────────────────────────────────────────────── */

function Deleted() {
  return (
    <div className={CARD}>
      <h2 className="m-0 font-display text-2xl font-bold text-bg">
        Your account has been deleted
      </h2>
      <p className="m-0 mt-3 text-sm leading-relaxed text-dark-muted">
        Your Azimuth account, email and synced waypoints have been permanently
        removed. Deleted data is cleared from backups within 7 days. A
        confirmation email is on its way.
      </p>
      <p className="m-0 mt-3 text-sm leading-relaxed text-dark-muted">
        Your Explorer purchase belongs to your App Store or Google Play account
        and can still be restored if you sign up again.
      </p>
    </div>
  );
}
