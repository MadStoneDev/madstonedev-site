import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { clearSession } from "@/lib/azimuth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  clearSession(res);
  return res;
}
