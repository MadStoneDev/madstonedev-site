"use client";

import { useEffect, useState } from "react";

import { api } from "../client";
import { CARD, GOLD_BTN, INPUT, LABEL, LINK, Notice } from "../ui";

export default function ConfirmEmailClient() {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("token");
    setToken(t);
    setReady(true);
    if (t) window.history.replaceState({}, "", window.location.pathname);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setError(null);
    const r = await api<{ error?: string }>(
      "/api/azimuth/account/email-confirm",
      { body: { token, password } },
    );
    setBusy(false);
    if (r.ok) setDone(true);
    else setError(r.data.error ?? "Couldn’t confirm the email change.");
  }

  if (!ready) return null;

  return (
    <div className={CARD}>
      <h1 className="m-0 font-display text-2xl font-bold text-bg">
        Confirm your new email
      </h1>

      {done ? (
        <div className="mt-4">
          <Notice kind="success">
            Your email address has been changed. Use the new address next time
            you sign in to Azimuth.
          </Notice>
        </div>
      ) : !token ? (
        <div className="mt-4">
          <Notice kind="error">
            This email-change link is invalid or has expired. Request a new one
            from the app, or go to your{" "}
            <a href="/azimuth/account" className={LINK}>
              account
            </a>
            .
          </Notice>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
          <p className="m-0 text-sm leading-relaxed text-dark-muted">
            Enter your current password to confirm the change to your new email
            address.
          </p>
          <div>
            <label className={LABEL} htmlFor="az-ce-pw">
              Current password
            </label>
            <input
              id="az-ce-pw"
              className={INPUT}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <Notice kind="error">{error}</Notice>}

          <button type="submit" className={`${GOLD_BTN} mt-1`} disabled={busy}>
            {busy ? "Please wait…" : "Confirm email change"}
          </button>
        </form>
      )}
    </div>
  );
}
