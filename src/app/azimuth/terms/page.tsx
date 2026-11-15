import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";

import SiteHeader, { type HeaderLink } from "@/components/site/site-header";
import SiteFooter from "@/components/site/site-footer";

export const metadata: Metadata = {
  title: "Azimuth Compass — Terms of use",
  description:
    "Terms of use for Azimuth Compass. How you can use the app, how purchases and accounts work, and the limits that apply.",
  alternates: { canonical: "/azimuth/terms" },
};

const NAV: HeaderLink[] = [
  { label: "Features", href: "/azimuth#features" },
  { label: "Support", href: "/azimuth#support" },
  { label: "All apps", href: "/#apps" },
];

const SECTIONS: { heading: string; body: ReactNode }[] = [
  {
    heading: "Using the app",
    body: "Azimuth Compass is a compass and prismatic-sighting app. You're welcome to use it on your own devices for your own navigation. It's a tool to help you take and save bearings, not a certified instrument, so don't rely on it alone where a wrong reading could put someone at risk. Always carry a backup when it matters.",
  },
  {
    heading: "Accounts",
    body: "You don't need an account to use the compass. If you create one to save and sync waypoints, keep your sign-in details to yourself and let me know if you think someone else has got into your account. You're responsible for what happens under your account, and I can suspend an account that's being used to break these terms.",
  },
  {
    heading: "Purchases",
    body: "Some features may be offered as a paid purchase or subscription. Purchases are made through the app store on your device and are handled by RevenueCat, which manages the purchase and tells the app what you've bought. Billing, renewals, refunds and cancellations are handled by the app store under its own terms, not by me. Cancel or manage a subscription in your app store account.",
  },
  {
    heading: "Your waypoints",
    body: "The waypoints you save stay yours. When you're signed in they're stored on my own server so they sync across your devices, as set out in the privacy policy. Keep your own copy of anything you can't afford to lose. I may remove content that's unlawful or that's being used to harm others.",
  },
  {
    heading: "Acceptable use",
    body: "Don't use the app to break the law, don't try to pull it apart, overload it or get into other people's accounts or data, and don't resell or pass it off as your own. The app is licensed to you to use, not sold.",
  },
  {
    heading: "No warranty",
    body: "The app is provided as it is, without warranties of any kind. I can't promise it will always be accurate, available or free of faults. To the extent the law allows, I'm not liable for loss that comes from using, or not being able to use, the app. Nothing here takes away rights you have under Australian Consumer Law that can't be excluded.",
  },
  {
    heading: "Changes",
    body: "I may update the app and these terms over time. If these terms change, the updated version will be posted on this page with a new date. Carrying on using the app means those terms apply.",
  },
  {
    heading: "Governing law",
    body: "These terms are governed by the law of Australia.",
  },
];

export default function AzimuthTermsPage() {
  return (
    <>
      <SiteHeader links={NAV} />

      <main className="site-container max-w-[760px] py-20">
        <div className="flex flex-col gap-3">
          <span className="font-mono text-[13px] uppercase tracking-[0.08em] text-accent">
            Azimuth Compass
          </span>
          <h1 className="m-0 font-display text-[clamp(40px,6vw,64px)] font-bold leading-[0.98] tracking-[-0.035em]">
            Terms of use
          </h1>
          <p className="mt-2 text-sm text-muted">Last updated: 15 November 2026</p>
        </div>

        <div className="mt-12 rounded-3xl border border-line bg-surface p-8 sm:p-12">
          <p className="m-0 text-lg leading-[1.7] text-body">
            These terms cover using Azimuth Compass. For what the app does with
            your information, see the{" "}
            <Link
              href="/azimuth/privacy"
              className="text-accent underline underline-offset-2"
            >
              privacy policy
            </Link>
            .
          </p>

          <div className="mt-10 flex flex-col gap-9">
            {SECTIONS.map((s) => (
              <div key={s.heading}>
                <h2 className="m-0 mb-2 text-xl">{s.heading}</h2>
                <p className="m-0 leading-[1.7] text-body">{s.body}</p>
              </div>
            ))}

            <div>
              <h2 className="m-0 mb-2 text-xl">Contact</h2>
              <p className="m-0 leading-[1.7] text-body">
                Questions about these terms can be sent to{" "}
                <a
                  href="mailto:hello@madstone.dev"
                  className="text-accent underline underline-offset-2"
                >
                  hello@madstone.dev
                </a>
                .
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10">
          <Link
            href="/azimuth"
            className="font-semibold text-ink underline underline-offset-2 hover:text-accent"
          >
            ← Back to Azimuth Compass
          </Link>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
