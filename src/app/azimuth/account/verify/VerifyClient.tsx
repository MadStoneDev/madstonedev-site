"use client";

import { useEffect, useState } from "react";

import { api } from "../client";
import { CARD, LINK, Notice } from "../ui";

type State = "working" | "done" | "error";

export default function VerifyClient() {
  const [state, setState] = useState<State>("working");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (token) window.history.replaceState({}, "", window.location.pathname);

    if (!token) {
      setState("error");
      setMessage("This verification link is invalid or has expired.");
      return;
    }
    (async () => {
      const r = await api<{ error?: string }>(
        "/api/azimuth/account/verify-confirm",
        { body: { token } },
      );
      if (r.ok) {
        setState("done");
      } else {
        setState("error");
        setMessage(
          r.data.error ??
            "This verification link is invalid or has expired. Request a new one from the app.",
        );
      }
    })();
  }, []);

  return (
    <div className={CARD}>
      <h1 className="m-0 font-display text-2xl font-bold text-bg">
        Verify your email
      </h1>
      <div className="mt-4">
        {state === "working" && (
          <p className="m-0 font-mono text-sm text-dark-muted-2">Verifying…</p>
        )}
        {state === "done" && (
          <Notice kind="success">
            Your email address is verified. You can close this page and return to
            Azimuth.
          </Notice>
        )}
        {state === "error" && (
          <Notice kind="error">
            {message}{" "}
            <a href="/azimuth/account" className={LINK}>
              Go to your account
            </a>
            .
          </Notice>
        )}
      </div>
    </div>
  );
}
