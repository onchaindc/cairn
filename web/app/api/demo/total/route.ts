import { NextResponse } from "next/server";
import { DemoError, clientIp, decryptTotal, friendlyDemoError, getSession, missingKeys, rateLimit } from "@/lib/demo/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/demo/total: the demo auditor decrypts the running total for the
// session's asset. Decryption is an off-chain KMS call (no tx, no gas).
export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(ip, "total", 30, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, code: "rate_limited", error: friendlyDemoError("rate_limited") }, { status: 429 });
  }
  if (missingKeys().length > 0) {
    return NextResponse.json({ ok: false, code: "no_keys", error: friendlyDemoError("no_keys") }, { status: 503 });
  }

  let body: { sessionId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, code: "bad_request", error: friendlyDemoError("bad_request") }, { status: 400 });
  }

  const session = typeof body.sessionId === "string" ? getSession(body.sessionId) : null;
  if (!session) {
    return NextResponse.json({ ok: false, code: "no_session", error: friendlyDemoError("no_session") }, { status: 404 });
  }

  try {
    const result = await decryptTotal(session);
    return NextResponse.json(result);
  } catch (err) {
    const code = err instanceof DemoError ? err.code : "chain_error";
    return NextResponse.json({ ok: false, code, error: friendlyDemoError(code) }, { status: 502 });
  }
}
