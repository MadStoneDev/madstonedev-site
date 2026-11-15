import type { Metadata } from "next";

import { AccountShell } from "./ui";
import AccountClient from "./AccountClient";

export const metadata: Metadata = {
  title: "Azimuth Compass — Account, data export and deletion",
  description:
    "Export or delete your Azimuth Compass account. Sign in to download your waypoints as JSON or GPX, or permanently delete your account and synced data.",
  alternates: { canonical: "/azimuth/account" },
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8">
      <h2 className="m-0 mb-2 font-mono text-sm uppercase tracking-[0.12em] text-[#E5C158]">
        {title}
      </h2>
      <div className="flex flex-col gap-3 text-[15px] leading-[1.7] text-dark-muted">
        {children}
      </div>
    </section>
  );
}

export default function AzimuthAccountPage() {
  return (
    <AccountShell>
      {/* Public explanation — readable without signing in (for app-store review). */}
      <div>
        <p className="m-0 font-mono text-xs uppercase tracking-[0.14em] text-dark-muted-2">
          Azimuth Compass · MadStoneDev
        </p>
        <h1 className="m-0 mt-3 font-display text-[clamp(32px,5vw,48px)] font-bold leading-[1.02] text-bg">
          Your account &amp; data
        </h1>
        <p className="m-0 mt-4 text-[15px] leading-[1.7] text-dark-muted">
          Azimuth Compass is a compass and navigation app by MadStoneDev. An
          account is optional and only syncs your saved waypoints across your
          devices. This page lets you export your data or permanently delete
          your account. You can do the same in the app.
        </p>
      </div>

      <Section title="How to delete your account">
        <p className="m-0">
          <strong className="text-bg">In the app:</strong> open{" "}
          <span className="text-bg">Settings → Account → Delete account</span>,
          then confirm.
        </p>
        <p className="m-0">
          <strong className="text-bg">Here:</strong> sign in below, review your
          data, then choose <span className="text-bg">Delete account</span>.
          You&apos;ll re-enter your password and type DELETE to confirm.
        </p>
      </Section>

      <Section title="What gets deleted">
        <p className="m-0">
          Deleting your account permanently removes your{" "}
          <span className="text-bg">
            account, email address and all synced waypoints
          </span>{" "}
          (including their positions) from the server. This can&apos;t be
          undone. Deleted data is also removed from backups within 7 days.
        </p>
        <p className="m-0">
          <strong className="text-bg">Not stored on the server:</strong>{" "}
          Backtrack trails and imported GPX trails stay only on your phone and
          are never uploaded. Delete those in the app.
        </p>
      </Section>

      <Section title="Explorer purchase">
        <p className="m-0">
          The Explorer upgrade belongs to your App Store or Google Play account,
          not to your Azimuth account. Deleting your account does{" "}
          <span className="text-bg">not</span> refund it, and{" "}
          <span className="text-bg">Restore purchases</span> still works if you
          sign up again or reinstall.
        </p>
      </Section>

      <Section title="Need help?">
        <p className="m-0">
          Can&apos;t sign in or stuck? Email{" "}
          <a
            href="mailto:hello@madstone.dev"
            className="text-[#E5C158] underline underline-offset-2 hover:brightness-110"
          >
            hello@madstone.dev
          </a>{" "}
          and we&apos;ll help.
        </p>
      </Section>

      {/* Sign-in / dashboard island. */}
      <AccountClient />
    </AccountShell>
  );
}
