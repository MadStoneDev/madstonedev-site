"use client";

import { useEffect, useState } from "react";

import { api } from "../client";
import { CARD, GOLD_BTN, INPUT, LABEL, LINK, Notice } from "../ui";

export default function ResetClient() {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Read the token from the URL once, then strip it from the address bar so it
  // doesn't linger in history. Tokens never go to our own logs or URLs.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("token");
    setToken(t);
    setReady(true);
    if (t) window.history.replaceState({}, "", window.location.pathname);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords don’t match.");
      return;
    }
    setBusy(true);
    setError(null);
    const r = await api<{ error?: string }>("/api/azimuth/account/reset-confirm", {
      body: { token, password, passwordConfirm: confirm },
    });
    setBusy(false);
    if (r.ok) setDone(true);
    else setError(r.data.error ?? "Couldn’t reset your password.");
  }

  if (!ready) return null;

  return (
    <div className={CARD}>
      <h1 className="m-0 font-display text-2xl font-bold text-bg">
        Reset your password
      </h1>

      {done ? (
        <div className="mt-4">
          <Notice kind="success">
            Your password has been updated. Open Azimuth and sign in with your
            new password.
          </Notice>
        </div>
      ) : !token ? (
        <div className="mt-4">
          <Notice kind="error">
            This reset link is invalid or has expired. Request a new one from the
            app, or from the{" "}
            <a href="/azimuth/account" className={LINK}>
              account page
            </a>
            .
          </Notice>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
          <p className="m-0 text-sm leading-relaxed text-dark-muted">
            Choose a new password for your Azimuth account.
          </p>
          <div>
            <label className={LABEL} htmlFor="az-new-pw">
              New password
            </label>
            <input
              id="az-new-pw"
              className={INPUT}
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL} htmlFor="az-new-pw2">
              Confirm new password
            </label>
            <input
              id="az-new-pw2"
              className={INPUT}
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>

          {error && <Notice kind="error">{error}</Notice>}

          <button type="submit" className={`${GOLD_BTN} mt-1`} disabled={busy}>
            {busy ? "Please wait…" : "Set new password"}
          </button>
        </form>
      )}
    </div>
  );
}
