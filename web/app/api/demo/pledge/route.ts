import { NextResponse } from "next/server";
import {
  DemoError,
  clientIp,
  friendlyDemoError,
  getSession,
  missingKeys,
  pledge,
  rateLimit,
  saveSession,
  type DemoSession,
} from "@/lib/demo/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/demo/pledge: send a pledge from demo lender A or B, decrypt the
// outcome server-side, and return only what that lender may see: accept or
// reject, the tx hash, and the stone count. Other lenders' amounts are never
// returned to any client.
export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(ip, "pledge", 12, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, code: "rate_limited", error: friendlyDemoError("rate_limited") }, { status: 429 });
  }
  if (missingKeys().length > 0) {
    return NextResponse.json({ ok: false, code: "no_keys", error: friendlyDemoError("no_keys") }, { status: 503 });
  }

  let body: { sessionId?: string; lender?: string; amount?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, code: "bad_request", error: friendlyDemoError("bad_request") }, { status: 400 });
  }

  const { sessionId, lender, amount } = body;
  if (typeof sessionId !== "string" || (lender !== "a" && lender !== "b") || typeof amount !== "string") {
    return NextResponse.json({ ok: false, code: "bad_request", error: friendlyDemoError("bad_request") }, { status: 400 });
  }

  const session: DemoSession | null = getSession(sessionId);
  if (!session) {
    return NextResponse.json({ ok: false, code: "no_session", error: friendlyDemoError("no_session") }, { status: 404 });
  }

  try {
    const result = await pledge(session, lender, amount);
    return NextResponse.json(result);
  } catch (err) {
    const code = err instanceof DemoError ? err.code : "chain_error";
    return NextResponse.json({ ok: false, code, error: friendlyDemoError(code) }, { status: 502 });
  } finally {
    // Release the busy lock even on hard failures.
    session.busyUntil = 0;
    saveSession(session);
  }
}
