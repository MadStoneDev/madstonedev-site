import type { Metadata } from "next";

import { AccountShell } from "../ui";
import ResetClient from "./ResetClient";

export const metadata: Metadata = {
  title: "Azimuth Compass — Reset password",
  robots: { index: false, follow: false },
};

export default function AzimuthResetPage() {
  return (
    <AccountShell>
      <ResetClient />
    </AccountShell>
  );
}
