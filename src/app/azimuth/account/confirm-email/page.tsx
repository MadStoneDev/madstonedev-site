import type { Metadata } from "next";

import { AccountShell } from "../ui";
import ConfirmEmailClient from "./ConfirmEmailClient";

export const metadata: Metadata = {
  title: "Azimuth Compass — Confirm email change",
  robots: { index: false, follow: false },
};

export default function AzimuthConfirmEmailPage() {
  return (
    <AccountShell>
      <ConfirmEmailClient />
    </AccountShell>
  );
}
