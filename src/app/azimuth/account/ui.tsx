/*
 * Shared presentational pieces for the Azimuth account pages. No hooks and no
 * server-only imports, so it can be used from both server and client components.
 * Azimuth dark/gold identity (gold #E5C158) on the site's dark surface tokens.
 */
import type { ReactNode } from "react";
import Link from "next/link";

export const GOLD = "#E5C158";

export const CARD =
  "rounded-2xl border border-dark-line bg-dark-surface p-6 sm:p-8";
export const INPUT =
  "w-full rounded-xl border border-dark-line bg-dark px-4 py-3 font-mono text-sm text-bg placeholder:text-dark-muted-2 focus:border-[#E5C158] focus:outline-none";
export const LABEL =
  "mb-1.5 block font-mono text-xs uppercase tracking-[0.12em] text-dark-muted-2";
export const GOLD_BTN =
  "inline-flex items-center justify-center rounded-xl bg-[#E5C158] px-5 py-3 font-mono text-sm font-bold uppercase tracking-[0.14em] text-dark transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";
export const GHOST_BTN =
  "inline-flex items-center justify-center rounded-xl border border-dark-line bg-transparent px-5 py-3 font-mono text-sm font-semibold uppercase tracking-[0.12em] text-dark-muted transition hover:border-[#E5C158] hover:text-bg disabled:cursor-not-allowed disabled:opacity-50";
export const DANGER_BTN =
  "inline-flex items-center justify-center rounded-xl bg-[#E5484D] px-5 py-3 font-mono text-sm font-bold uppercase tracking-[0.14em] text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";
export const LINK = "text-[#E5C158] underline underline-offset-2 hover:brightness-110";

export function Wordmark() {
  return (
    <Link href="/azimuth" className="inline-flex items-center gap-3">
      <span
        aria-hidden
        className="inline-block h-[22px] w-[4px] rounded-[2px]"
        style={{ backgroundColor: GOLD }}
      />
      <span className="font-mono text-[17px] font-bold tracking-[0.3em] text-bg">
        AZIMUTH
      </span>
    </Link>
  );
}

/** Full-height dark shell with the Azimuth wordmark and a small legal footer. */
export function AccountShell({ children }: { children: ReactNode }) {
  return (
    <div className="on-dark min-h-dvh bg-dark text-bg">
      <header className="site-container flex items-center justify-between py-6">
        <Wordmark />
        <Link
          href="/azimuth"
          className="font-mono text-xs uppercase tracking-[0.12em] text-dark-muted-2 hover:text-bg"
        >
          ← Azimuth
        </Link>
      </header>

      <main className="site-container max-w-[640px] pb-24 pt-6">{children}</main>

      <footer className="site-container max-w-[640px] border-t border-dark-line py-8">
        <p className="m-0 font-mono text-xs leading-relaxed text-dark-muted-2">
          <Link href="/azimuth/privacy" className="hover:text-bg">
            Privacy policy
          </Link>
          {"  ·  "}
          <Link href="/azimuth/terms" className="hover:text-bg">
            Terms of use
          </Link>
          {"  ·  "}
          <a href="mailto:hello@madstone.dev" className="hover:text-bg">
            hello@madstone.dev
          </a>
        </p>
      </footer>
    </div>
  );
}

/** A short status/error line. */
export function Notice({
  kind,
  children,
}: {
  kind: "error" | "success" | "info";
  children: ReactNode;
}) {
  const border =
    kind === "error"
      ? "border-[#E5484D]"
      : kind === "success"
        ? "border-[#4c9a55]"
        : "border-dark-line";
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={`m-0 rounded-xl border ${border} bg-dark px-4 py-3 font-mono text-sm leading-relaxed text-dark-muted`}
    >
      {children}
    </p>
  );
}
