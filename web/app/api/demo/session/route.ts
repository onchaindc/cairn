import { NextResponse } from "next/server";
import { DemoError, clientIp, createSession, friendlyDemoError, missingKeys, rateLimit } from "@/lib/demo/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/demo/session: create a fresh demo asset (encrypted cap 100) and
// session. Costs one register tx from the attester demo wallet, so it is
// rate limited hard.
export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(ip, "session", 6, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, code: "rate_limited", error: friendlyDemoError("rate_limited") }, { status: 429 });
  }
  if (missingKeys().length > 0) {
    return NextResponse.json({ ok: false, code: "no_keys", error: friendlyDemoError("no_keys") }, { status: 503 });
  }
  try {
    const result = await createSession();
    return NextResponse.json(result);
  } catch (err) {
    const code = err instanceof DemoError ? err.code : "chain_error";
    return NextResponse.json({ ok: false, code, error: friendlyDemoError(code) }, { status: 502 });
  }
}
