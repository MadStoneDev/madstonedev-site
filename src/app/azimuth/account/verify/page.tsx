import type { Metadata } from "next";

import { AccountShell } from "../ui";
import VerifyClient from "./VerifyClient";

export const metadata: Metadata = {
  title: "Azimuth Compass — Verify email",
  robots: { index: false, follow: false },
};

export default function AzimuthVerifyPage() {
  return (
    <AccountShell>
      <VerifyClient />
    </AccountShell>
  );
}
