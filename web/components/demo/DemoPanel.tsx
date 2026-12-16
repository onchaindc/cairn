"use client";

// Home-page live demo. No wallet needed. Demo wallet keys live on the server;
// the browser only learns the acting lender's accept or reject, the auditor's
// decrypted total, and transaction hashes. A recorded-run replay covers live
// failures and missing demo wallets.
import { useCallback, useEffect, useRef, useState } from "react";
import { CairnStack } from "@/components/demo/CairnStack";
import { PaperResult } from "@/components/PaperResult";
import { Spinner, buttonClass, buttonSecondaryClass, inputClass } from "@/components/ui";
import { explorerTx, shortAddress } from "@/lib/config";
import { REPLAY_RUN, type ReplayStep } from "@/lib/replay-run";

type Tab = "a" | "b" | "auditor";

interface SessionInfo {
  id: string;
  assetId: `0x${string}`;
  registerTx: `0x${string}`;
}

interface LenderResult {
  accepted: boolean;
  tx: `0x${string}`;
}

interface TxEntry {
  key: string;
  label: string;
  hash: `0x${string}`;
}

interface Notice {
  text: string;
  offerReplay: boolean;
}

const REPLAY_STEP_MS = 1500;
const LIVE_FALLBACK = "The live demo did not respond. Check your connection, then try again.";
const RECORDED_NOT_READY =
  "The recorded run is not ready yet. The scripted BSC testnet run has to happen first. Use the live demo instead.";

const TABS: { key: Tab; label: string }[] = [
  { key: "a", label: "Lender A" },
  { key: "b", label: "Lender B" },
  { key: "auditor", label: "Auditor" },
];

const HAS_RECORDING = REPLAY_RUN.recorded && REPLAY_RUN.steps.length > 0;

function replayTitle(step: ReplayStep): string {
  if (step.kind === "register") return "Asset registered";
  if (step.kind === "pledge") return step.accepted ? "Pledge accepted" : "Pledge rejected";
  if (step.kind === "acl") return "Access blocked by permissions";
  return "Total decrypted";
}

function replayTxLabel(step: ReplayStep): string {
  if (step.kind === "register") return "Register asset";
  if (step.kind === "pledge") return step.who === "A" ? "Lender A pledge" : "Lender B pledge";
  return replayTitle(step);
}

function replaySnapshot(index: number): { stones: number; total: string | null } {
  let stones = 0;
  let total: string | null = null;
  for (const step of REPLAY_RUN.steps.slice(0, Math.max(0, index + 1))) {
    if (step.kind === "pledge" && step.accepted) stones += 1;
    if (step.kind === "audit" && step.total) total = step.total;
  }
  return { stones, total };
}

export function DemoPanel() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<Tab>("a");
  const [amountA, setAmountA] = useState("60");
  const [amountB, setAmountB] = useState("60");
  const [pending, setPending] = useState(false);
  const [stones, setStones] = useState(0);
  const [results, setResults] = useState<{ a: LenderResult | null; b: LenderResult | null }>({
    a: null,
    b: null,
  });
  const [total, setTotal] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [txLog, setTxLog] = useState<TxEntry[]>([]);
  const [showRejected, setShowRejected] = useState(false);
  const [rejectKey, setRejectKey] = useState(0);
  const [replayMode, setReplayMode] = useState(false);
  const [replayIndex, setReplayIndex] = useState(0);
  const [replayRunning, setReplayRunning] = useState(false);

  const rejectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replayFlashRef = useRef(-1);

  useEffect(() => {
    return () => {
      if (rejectTimer.current) clearTimeout(rejectTimer.current);
    };
  }, []);

  const flashReject = useCallback(() => {
    setShowRejected(true);
    setRejectKey((key) => key + 1);
    if (rejectTimer.current) clearTimeout(rejectTimer.current);
    const reduce =
      typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    rejectTimer.current = setTimeout(() => setShowRejected(false), reduce ? 600 : 460);
  }, []);

  // Step through a recorded run while it is playing.
  useEffect(() => {
    if (!replayMode || !replayRunning) return;
    if (replayIndex >= REPLAY_RUN.steps.length - 1) {
      setReplayRunning(false);
      return;
    }
    const timer = setTimeout(() => {
      setReplayIndex((index) => Math.min(index + 1, REPLAY_RUN.steps.length - 1));
    }, REPLAY_STEP_MS);
    return () => clearTimeout(timer);
  }, [replayMode, replayRunning, replayIndex]);

  // Show the rejected stone once when the recorded rejection step arrives.
  useEffect(() => {
    if (!replayMode || !HAS_RECORDING) return;
    const step = REPLAY_RUN.steps[replayIndex];
    if (step?.kind === "pledge" && step.accepted === false && replayFlashRef.current !== replayIndex) {
      replayFlashRef.current = replayIndex;
      flashReject();
    }
  }, [replayMode, replayIndex, flashReject]);

  const busy = pending || creating;
  const replayActive = replayMode && HAS_RECORDING;
  const snapshot = replayActive ? replaySnapshot(replayIndex) : null;
  const displayedStones = snapshot ? snapshot.stones : stones;
  const displayedTotal = replayActive ? (snapshot?.total ?? null) : tab === "auditor" ? total : null;
  const currentReplayStep = replayActive ? (REPLAY_RUN.steps[replayIndex] ?? null) : null;
  const replayDone = replayActive && replayIndex >= REPLAY_RUN.steps.length - 1;
  const activeResult = tab !== "auditor" ? results[tab] : null;
  const startPrimary = !session || replayActive;

  const ledger: TxEntry[] = replayActive
    ? REPLAY_RUN.steps.slice(0, replayIndex + 1).flatMap((step, index) =>
        step.tx
          ? [{ key: `replay-${index}`, label: replayTxLabel(step), hash: step.tx as `0x${string}` }]
          : [],
      )
    : txLog;

  function clearLiveSession() {
    setSession(null);
    setStones(0);
    setResults({ a: null, b: null });
    setTotal(null);
    setTxLog([]);
    setShowRejected(false);
  }

  function stopReplay() {
    setReplayMode(false);
    setReplayRunning(false);
    setReplayIndex(0);
    setShowRejected(false);
    replayFlashRef.current = -1;
    setNotice(null);
  }

  function startReplay() {
    setNotice(null);
    setReplayMode(true);
    setReplayRunning(true);
    setReplayIndex(0);
    setShowRejected(false);
    replayFlashRef.current = -1;
  }

  function handleRecordedClick() {
    if (replayActive) {
      stopReplay();
      return;
    }
    if (!HAS_RECORDING) {
      setNotice({ text: RECORDED_NOT_READY, offerReplay: false });
      return;
    }
    startReplay();
  }

  function selectTab(next: Tab) {
    setTab(next);
    setNotice(null);
  }

  async function startDemo() {
    if (busy) return;
    stopReplay();
    setCreating(true);
    setNotice(null);
    try {
      const res = await fetch("/api/demo/session", { method: "POST" });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        sessionId?: string;
        assetId?: string;
        registerTx?: string;
      } | null;
      if (
        !res.ok ||
        data?.ok !== true ||
        typeof data.sessionId !== "string" ||
        typeof data.assetId !== "string" ||
        typeof data.registerTx !== "string"
      ) {
        setNotice({
          text: data && typeof data.error === "string" ? data.error : LIVE_FALLBACK,
          offerReplay: true,
        });
        return;
      }
      const tx = data.registerTx as `0x${string}`;
      setSession({ id: data.sessionId, assetId: data.assetId as `0x${string}`, registerTx: tx });
      setStones(0);
      setResults({ a: null, b: null });
      setTotal(null);
      setShowRejected(false);
      setTab("a");
      setTxLog([{ key: "register", label: "Register asset", hash: tx }]);
    } catch {
      setNotice({ text: LIVE_FALLBACK, offerReplay: true });
    } finally {
      setCreating(false);
    }
  }

  async function pledge(lender: "a" | "b") {
    if (!session || busy) return;
    const raw = lender === "a" ? amountA : amountB;
    if (!/^[0-9]+$/.test(raw) || BigInt(raw) <= 0n) {
      setNotice({ text: "Enter an amount of 1 or more, then try again.", offerReplay: false });
      return;
    }
    if (BigInt(raw) > 1_000_000n) {
      setNotice({ text: "Enter an amount of 1,000,000 or less, then try again.", offerReplay: false });
      return;
    }

    setPending(true);
    setNotice(null);
    try {
      const res = await fetch("/api/demo/pledge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: session.id, lender, amount: raw }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        code?: string;
        error?: string;
        accepted?: boolean;
        tx?: string;
        stones?: number;
      } | null;

      if (
        !res.ok ||
        data?.ok !== true ||
        typeof data.accepted !== "boolean" ||
        typeof data.tx !== "string"
      ) {
        if (data?.code === "no_session") clearLiveSession();
        setNotice({
          text: data && typeof data.error === "string" ? data.error : LIVE_FALLBACK,
          offerReplay: true,
        });
        return;
      }

      const tx = data.tx as `0x${string}`;
      const accepted = data.accepted;
      setStones((prev) => (typeof data.stones === "number" ? data.stones : prev + (accepted ? 1 : 0)));
      setResults((prev) => ({ ...prev, [lender]: { accepted, tx } }));
      setTotal(null);
      setTxLog((prev) => [
        ...prev,
        {
          key: `${lender}-${tx}`,
          label: lender === "a" ? "Lender A pledge" : "Lender B pledge",
          hash: tx,
        },
      ]);
      if (!accepted) flashReject();
    } catch {
      setNotice({ text: LIVE_FALLBACK, offerReplay: true });
    } finally {
      setPending(false);
    }
  }

  async function decryptTotal() {
    if (!session || busy) return;
    setPending(true);
    setNotice(null);
    try {
      const res = await fetch("/api/demo/total", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: session.id }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        code?: string;
        error?: string;
        total?: string | number;
        stones?: number;
      } | null;

      if (!res.ok || data?.ok !== true || (typeof data.total !== "string" && typeof data.total !== "number")) {
        if (data?.code === "no_session") clearLiveSession();
        setNotice({
          text: data && typeof data.error === "string" ? data.error : LIVE_FALLBACK,
          offerReplay: true,
        });
        return;
      }

      setTotal(String(data.total));
      if (typeof data.stones === "number") setStones(data.stones);
    } catch {
      setNotice({ text: LIVE_FALLBACK, offerReplay: true });
    } finally {
      setPending(false);
    }
  }

  const activeTabLabel = tab === "a" ? "Lender A" : "Lender B";
  const amountValue = tab === "a" ? amountA : amountB;
  const setAmount = tab === "a" ? setAmountA : setAmountB;

  return (
    <section
      aria-labelledby="demo-title"
      aria-busy={busy}
      className="overflow-hidden rounded-xl border border-line bg-surface"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="demo-title" className="font-heading text-xl font-semibold tracking-tight text-fg">
            Live demo
          </h2>
          <p className="font-mono text-[11px] text-muted">No wallet needed</p>
        </div>
        <p className="inline-flex min-h-7 items-center rounded-full border border-line bg-bg px-2.5 font-mono text-[11px] text-muted">
          Demo wallets, testnet only
        </p>
      </header>

      <div className="grid lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        {/* Centerpiece: the cairn */}
        <div className="min-w-0 border-b border-line p-4 sm:p-6 lg:border-b-0 lg:border-r">
          <div className="rounded-xl border border-line bg-bg px-3 py-4 sm:px-4 sm:py-5">
            <CairnStack
              acceptedCount={displayedStones}
              showRejected={showRejected}
              rejectKey={rejectKey}
              revealedTotal={displayedTotal}
            />
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void startDemo()}
              disabled={busy}
              className={startPrimary ? buttonClass : buttonSecondaryClass}
            >
              {creating ? <Spinner label="Registering asset..." /> : "Start new demo"}
            </button>
            <button
              type="button"
              onClick={handleRecordedClick}
              disabled={busy}
              className={buttonSecondaryClass}
            >
              {replayActive ? "Stop replay" : "Watch recorded run"}
            </button>
          </div>

          {session && !replayActive && (
            <p className="mt-3 break-hex font-mono text-[11px] text-muted">asset {shortAddress(session.assetId)}</p>
          )}
        </div>

        {/* Controls and results */}
        <div className="min-w-0 p-4 sm:p-6">
          {replayActive ? (
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[11px] tracking-[0.08em] text-muted">Recorded run</p>
              <p className="font-mono text-[11px] text-muted">
                {replayIndex + 1} / {REPLAY_RUN.steps.length}
              </p>
            </div>
          ) : (
            <div
              role="tablist"
              aria-label="Demo roles"
              className="grid grid-cols-1 gap-1 rounded-xl border border-line bg-bg p-1 sm:grid-cols-3"
            >
              {TABS.map((item) => {
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    id={`demo-tab-${item.key}`}
                    aria-selected={active}
                    aria-controls="demo-tab-panel"
                    disabled={busy}
                    onClick={() => selectTab(item.key)}
                    className={
                      "inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 " +
                      (active
                        ? "bg-gold font-semibold text-ink"
                        : "font-medium text-muted hover:bg-surface hover:text-fg")
                    }
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}

          {notice && (
            <div role="status" className="mt-4 rounded-xl border border-line bg-bg p-4 text-sm">
              <p className="leading-relaxed text-fg">{notice.text}</p>
              {notice.offerReplay && !replayActive && (
                <div className="mt-3">
                  <button type="button" onClick={handleRecordedClick} className={buttonSecondaryClass}>
                    Watch recorded run
                  </button>
                </div>
              )}
            </div>
          )}

          {replayActive ? (
            <div className="mt-4">
              {currentReplayStep && (
                <div aria-live="polite">
                  <PaperResult
                    verdict={
                      currentReplayStep.kind === "pledge"
                        ? currentReplayStep.accepted
                          ? "accepted"
                          : "rejected"
                        : "plain"
                    }
                    eyebrow={
                      currentReplayStep.kind === "pledge"
                        ? `Recorded run: Lender ${currentReplayStep.who}`
                        : "Recorded run"
                    }
                    title={currentReplayStep.kind === "pledge" ? undefined : replayTitle(currentReplayStep)}
                    tx={currentReplayStep.tx ? (currentReplayStep.tx as `0x${string}`) : null}
                  >
                    <p>{currentReplayStep.sentence}</p>
                    <p className="mt-2 text-xs text-ink/60">
                      Recorded on {REPLAY_RUN.recordedAt.slice(0, 10)} with real BSC testnet transactions.
                    </p>
                  </PaperResult>
                </div>
              )}
              {replayDone && (
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  Replay finished. Start a new demo to run the story live.
                </p>
              )}
            </div>
          ) : !session ? (
            <div className="mt-5" id="demo-tab-panel" role="tabpanel" aria-labelledby={`demo-tab-${tab}`}>
              <h3 className="font-heading text-2xl font-semibold tracking-tight text-fg">Start with a fresh asset</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Use Start new demo to begin. Each run uses real BSC testnet transactions.
              </p>
              <ol className="mt-5 divide-y divide-line border-y border-line">
                <li className="flex gap-3 py-3 text-sm leading-relaxed text-muted">
                  <span className="font-mono text-[11px] leading-5 text-muted">01</span>
                  <span>The server registers a fresh asset with an encrypted cap of 100.</span>
                </li>
                <li className="flex gap-3 py-3 text-sm leading-relaxed text-muted">
                  <span className="font-mono text-[11px] leading-5 text-muted">02</span>
                  <span>Lender A and Lender B pledge encrypted amounts. Each lender sees only their own result.</span>
                </li>
                <li className="flex gap-3 py-3 text-sm leading-relaxed text-muted">
                  <span className="font-mono text-[11px] leading-5 text-muted">03</span>
                  <span>The auditor decrypts the running total. Individual pledges stay hidden.</span>
                </li>
              </ol>
            </div>
          ) : (
            <div className="mt-5" id="demo-tab-panel" role="tabpanel" aria-labelledby={`demo-tab-${tab}`}>
              {tab !== "auditor" ? (
                <div>
                  <h3 className="font-heading text-2xl font-semibold tracking-tight text-fg">{activeTabLabel}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    Pledge an amount. Only {activeTabLabel} sees the result.
                  </p>

                  <form
                    className="mt-5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void pledge(tab);
                    }}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <label htmlFor={`amount-${tab}`} className="text-sm font-medium text-fg">
                        Amount
                      </label>
                      <span className="font-mono text-[11px] tracking-[0.04em] text-muted">Encrypted</span>
                    </div>
                    <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
                      <div className="relative min-w-0 flex-1">
                        <input
                          id={`amount-${tab}`}
                          className={inputClass + " pr-16"}
                          inputMode="numeric"
                          pattern="[0-9]*"
                          autoComplete="off"
                          enterKeyHint="done"
                          aria-describedby={`amount-${tab}-hint`}
                          value={amountValue}
                          onChange={(event) => setAmount(event.target.value.replace(/[^0-9]/g, ""))}
                        />
                        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-[11px] text-muted">
                          units
                        </span>
                      </div>
                      <button type="submit" disabled={busy} className={buttonClass}>
                        {pending ? <Spinner label="Sending pledge..." /> : "Pledge"}
                      </button>
                    </div>
                    <p id={`amount-${tab}-hint`} className="mt-2 text-xs leading-relaxed text-muted">
                      Whole units. Other lenders never see it.
                    </p>
                  </form>

                  {activeResult && (
                    <div className="mt-5" aria-live="polite">
                      <PaperResult
                        verdict={activeResult.accepted ? "accepted" : "rejected"}
                        eyebrow={activeTabLabel}
                        tx={activeResult.tx}
                      >
                        <p>
                          {activeResult.accepted
                            ? "The pledge fits under the cap, so the contract accepted it."
                            : "The pledge does not fit under the cap, so the contract rejected it."}
                        </p>
                      </PaperResult>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <h3 className="font-heading text-2xl font-semibold tracking-tight text-fg">Auditor</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    Decrypt the running total. Individual pledges stay hidden.
                  </p>
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => void decryptTotal()}
                      disabled={busy}
                      className={buttonClass}
                    >
                      {pending ? <Spinner label="Decrypting total..." /> : "Decrypt total"}
                    </button>
                  </div>

                  {total !== null && (
                    <div className="mt-5" aria-live="polite">
                      <PaperResult verdict="plain" eyebrow="Auditor view" title="Total pledged">
                        <div className="flex items-baseline gap-3">
                          <span className="font-mono text-5xl font-medium leading-none tracking-tight">{total}</span>
                          <span className="font-mono text-xs text-ink/60">units</span>
                        </div>
                        <p className="mt-3">
                          The auditor sees the running total only, and individual pledges stay hidden.
                        </p>
                      </PaperResult>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {ledger.length > 0 && (
        <div className="border-t border-line px-4 py-4 sm:px-6">
          <p className="font-mono text-[11px] tracking-[0.08em] text-muted">
            {replayActive ? "Recorded transactions" : "Session transactions"}
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {ledger.map((entry) => (
              <li key={entry.key} className="min-w-0 max-w-full">
                <a
                  href={explorerTx(entry.hash)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`View ${entry.label} transaction on BscScan`}
                  className="flex min-h-[44px] max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl border border-line bg-bg px-3 py-1.5 text-xs transition-colors hover:border-muted"
                >
                  <span className="text-fg">{entry.label}</span>
                  <span className="break-hex font-mono text-[11px] text-muted">{shortAddress(entry.hash)}</span>
                  <span className="font-mono text-[11px] text-muted underline decoration-muted/50 underline-offset-2">
                    BscScan
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
