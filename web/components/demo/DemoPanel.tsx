"use client";

// The live demo panel: the home page centerpiece. No wallet needed. The demo
// wallets live on the server (env vars); the browser only ever learns
// accept/reject for the lender whose tab is active, the total for the
// auditor, and tx hashes for BscScan. A recorded-run replay is the fallback
// when the live demo wallets are unconfigured or out of testnet BNB.
import { useEffect, useRef, useState } from "react";
import { CairnStack } from "@/components/demo/CairnStack";
import { PaperResult } from "@/components/PaperResult";
import { Field, SectionLabel, Spinner, TxLink, buttonClass, buttonSecondaryClass, inputClass } from "@/components/ui";
import { explorerTx, shortAddress } from "@/lib/config";
import { REPLAY_RUN, type ReplayStep } from "@/lib/replay-run";

type Tab = "a" | "b" | "auditor";

interface SessionInfo {
  id: string;
  assetId: string;
  registerTx: string;
}

interface LiveResult {
  lender: "a" | "b";
  accepted: boolean;
  tx: string;
}

interface DemoErrorState {
  text: string;
  offerReplay: boolean;
}

const REPLAY_STEP_MS = 1200;

function replayTitle(step: ReplayStep): string {
  if (step.kind === "register") return "Asset registered";
  if (step.kind === "pledge") return step.accepted ? "Pledge accepted" : "Pledge rejected";
  if (step.kind === "acl") return "Blocked by permissions";
  return "Total decrypted";
}

export function DemoPanel() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<Tab>("a");
  const [amountA, setAmountA] = useState("60");
  const [amountB, setAmountB] = useState("60");
  const [pending, setPending] = useState(false);
  const [stones, setStones] = useState(0);
  const [liveResult, setLiveResult] = useState<LiveResult | null>(null);
  const [total, setTotal] = useState<string | null>(null);
  const [error, setError] = useState<DemoErrorState | null>(null);
  const [showRejected, setShowRejected] = useState(false);

  // replay playback
  const [replaying, setReplaying] = useState(false);
  const [replayIdx, setReplayIdx] = useState(0);

  const rejectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replayTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (rejectTimer.current) clearTimeout(rejectTimer.current);
      if (replayTimer.current) clearInterval(replayTimer.current);
    };
  }, []);

  function flashReject() {
    setShowRejected(true);
    if (rejectTimer.current) clearTimeout(rejectTimer.current);
    rejectTimer.current = setTimeout(() => setShowRejected(false), 900);
  }

  function stopReplayTimers() {
    if (replayTimer.current) {
      clearInterval(replayTimer.current);
      replayTimer.current = null;
    }
  }

  function stopReplay() {
    stopReplayTimers();
    setReplaying(false);
    setReplayIdx(0);
    setTotal(null);
  }

  function playReplay() {
    if (!REPLAY_RUN.recorded) {
      setError({
        text: "The recorded run is captured during the first scripted testnet run. The live demo above is the real thing; try it first.",
        offerReplay: false,
      });
      return;
    }
    setError(null);
    setLiveResult(null);
    setTotal(null);
    setSession(null);
    setStones(0);
    setReplayIdx(0);
    setReplaying(true);
    stopReplayTimers();
    replayTimer.current = setInterval(() => {
      setReplayIdx((idx) => {
        const next = idx + 1;
        if (next >= REPLAY_RUN.steps.length) {
          stopReplayTimers();
          setReplaying(false);
          return idx;
        }
        return next;
      });
    }, REPLAY_STEP_MS);
  }

  // Drive the visualization from the replay position.
  useEffect(() => {
    if (!replaying && replayIdx === 0) return;
    const steps = REPLAY_RUN.steps.slice(0, replayIdx + 1);
    let count = 0;
    let rejectedNow = false;
    for (const s of steps) {
      if (s.kind === "pledge") {
        if (s.accepted) count += 1;
        else rejectedNow = true;
      }
    }
    setStones(count);
    if (rejectedNow) flashReject();
    const audit = steps.find((s) => s.kind === "audit");
    setTotal(audit?.total ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayIdx]);

  async function startDemo() {
    stopReplay();
    setCreating(true);
    setError(null);
    setLiveResult(null);
    setTotal(null);
    try {
      const res = await fetch("/api/demo/session", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError({ text: data.error ?? "The live demo is unavailable right now.", offerReplay: true });
      } else {
        setSession({ id: data.sessionId, assetId: data.assetId, registerTx: data.registerTx });
        setStones(0);
        setTab("a");
      }
    } catch {
      setError({ text: "Could not reach the demo service. Check the connection, then try again.", offerReplay: true });
    } finally {
      setCreating(false);
    }
  }

  async function pledge(lender: "a" | "b") {
    if (!session || pending) return;
    const amount = lender === "a" ? amountA : amountB;
    setPending(true);
    setError(null);
    setLiveResult(null);
    try {
      const res = await fetch("/api/demo/pledge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: session.id, lender, amount }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError({ text: data.error ?? "The live demo is unavailable right now.", offerReplay: true });
      } else {
        setStones(data.stones);
        setLiveResult({ lender, accepted: data.accepted, tx: data.tx });
        if (!data.accepted) flashReject();
      }
    } catch {
      setError({ text: "Could not reach the demo service. Check the connection, then try again.", offerReplay: true });
    } finally {
      setPending(false);
    }
  }

  async function decryptTotal() {
    if (!session || pending) return;
    setPending(true);
    setError(null);
    setTotal(null);
    try {
      const res = await fetch("/api/demo/total", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: session.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError({ text: data.error ?? "The live demo is unavailable right now.", offerReplay: true });
      } else {
        setTotal(data.total);
        setStones(data.stones);
      }
    } catch {
      setError({ text: "Could not reach the demo service. Check the connection, then try again.", offerReplay: true });
    } finally {
      setPending(false);
    }
  }

  const replayActive = replaying || replayIdx > 0;
  const currentReplayStep: ReplayStep | null =
    REPLAY_RUN.recorded && replayIdx > 0 ? (REPLAY_RUN.steps[replayIdx - 1] ?? null) : null;
  const busy = pending || creating;

  const tabs: { key: Tab; label: string }[] = [
    { key: "a", label: "Lender A" },
    { key: "b", label: "Lender B" },
    { key: "auditor", label: "Auditor" },
  ];

  return (
    <section className="rounded-xl border border-line bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <SectionLabel>Live demo</SectionLabel>
        <p className="font-mono text-xs text-muted">Demo wallets, testnet only</p>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        {/* centerpiece + controls */}
        <div className="min-w-0">
          <div className="rounded-xl border border-line bg-bg p-4">
            <CairnStack acceptedCount={stones} showRejected={showRejected} />
          </div>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => void startDemo()}
              disabled={busy}
              className={buttonClass + " flex-1"}
              title="Register a fresh asset with an encrypted cap of 100 and reset the stack"
            >
              {creating ? <Spinner label="Registering asset..." /> : "Start new demo"}
            </button>
            <button
              onClick={() => (replayActive ? stopReplay() : playReplay())}
              disabled={busy}
              className={buttonSecondaryClass + " flex-1"}
              title="Play the recorded testnet run with its real transactions"
            >
              {replayActive ? "Stop replay" : "Watch recorded run"}
            </button>
          </div>
          {session && (
            <p className="break-hex mt-3 font-mono text-xs text-muted">
              asset {shortAddress(session.assetId)} ·{" "}
              <a
                href={explorerTx(session.registerTx as `0x${string}`)}
                target="_blank"
                rel="noreferrer"
                className="underline decoration-dotted underline-offset-4 hover:text-fg"
              >
                register tx on BscScan
              </a>
            </p>
          )}
        </div>

        {/* tabs + forms + results */}
        <div className="min-w-0">
          <div className="grid grid-cols-1 gap-1 rounded-xl border border-line bg-bg p-1 sm:grid-cols-3">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                disabled={busy}
                className={
                  "min-h-[44px] rounded-lg px-3 text-sm font-medium " +
                  (tab === t.key ? "bg-gold text-ink" : "text-muted hover:text-fg") +
                  (busy ? " cursor-not-allowed opacity-60" : "")
                }
                aria-pressed={tab === t.key}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="mt-4">
            {!session && !replayActive && (
              <div className="rounded-xl border border-line bg-bg p-5 text-sm text-muted">
                <p className="text-fg">Start the demo to register a fresh asset with an encrypted cap of 100.</p>
                <p className="mt-2">Pledge as Lender A, then as Lender B, and decrypt the total as the Auditor. Every step is a real transaction on BSC testnet; amounts stay encrypted the whole way through.</p>
              </div>
            )}

            {session && !replayActive && (
              <>
                {tab !== "auditor" ? (
                  <Field
                    label={`Pledge as ${tab === "a" ? "Lender A" : "Lender B"}`}
                    hint="Whole units. The amount is encrypted on the server and stays unreadable on-chain."
                  >
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <input
                        className={inputClass + " sm:max-w-[200px]"}
                        inputMode="numeric"
                        aria-label={`Pledge amount for ${tab === "a" ? "Lender A" : "Lender B"}`}
                        value={tab === "a" ? amountA : amountB}
                        onChange={(e) => (tab === "a" ? setAmountA(e.target.value.replace(/[^0-9]/g, "")) : setAmountB(e.target.value.replace(/[^0-9]/g, "")))}
                      />
                      <button onClick={() => void pledge(tab as "a" | "b")} disabled={busy} className={buttonClass}>
                        {pending ? <Spinner label="Encrypting, sending, decrypting..." /> : "Pledge"}
                      </button>
                    </div>
                  </Field>
                ) : (
                  <div>
                    <button onClick={() => void decryptTotal()} disabled={busy} className={buttonClass}>
                      {pending ? <Spinner label="Decrypting via the Zama relayer..." /> : "Decrypt total"}
                    </button>
                    <p className="mt-2 text-xs text-muted">
                      The auditor decrypts the running total only. Individual pledges stay hidden from the auditor too.
                    </p>
                  </div>
                )}
              </>
            )}

            {replayActive && REPLAY_RUN.recorded && !currentReplayStep && (
              <div className="rounded-xl border border-line bg-bg p-5 text-sm text-muted">
                Replaying the recorded testnet run from {new Date(REPLAY_RUN.recordedAt).toLocaleString()}.
              </div>
            )}

            {/* live result */}
            {liveResult && !replayActive && (
              <div className="mt-4">
                <PaperResult
                  verdict={liveResult.accepted ? "accepted" : "rejected"}
                  title={liveResult.accepted ? "Pledge accepted" : "Pledge rejected"}
                  tx={liveResult.tx as `0x${string}`}
                >
                  {liveResult.accepted
                    ? "The pledge fits under the encrypted cap, so the contract accepted it and added one stone. Only you can see this result."
                    : "The pledge does not fit under the encrypted cap, so the contract rejected it and nothing moved. You learned nothing about other lenders."}
                </PaperResult>
              </div>
            )}

            {/* auditor result */}
            {total !== null && !replayActive && (
              <div className="mt-4">
                <PaperResult verdict="plain" title="Total decrypted">
                  <p>
                    Running total pledged against this asset:{" "}
                    <span className="font-mono text-base font-semibold">{total}</span>
                  </p>
                </PaperResult>
              </div>
            )}

            {/* replay result */}
            {currentReplayStep && (
              <div className="mt-4">
                <PaperResult
                  verdict={
                    currentReplayStep.kind === "pledge" ? (currentReplayStep.accepted ? "accepted" : "rejected") : "plain"
                  }
                  title={replayTitle(currentReplayStep)}
                  tx={(currentReplayStep.tx || null) as `0x${string}` | null}
                >
                  <p>
                    {currentReplayStep.sentence}
                    {currentReplayStep.kind === "audit" && currentReplayStep.total && (
                      <>
                        {" "}
                        <span className="font-mono text-base font-semibold">{currentReplayStep.total}</span>
                      </>
                    )}
                  </p>
                  <p className="mt-2 text-xs text-ink/70">
                    Recorded run from {new Date(REPLAY_RUN.recordedAt).toLocaleString()} with real testnet transactions.
                  </p>
                </PaperResult>
              </div>
            )}

            {/* errors: say what happened, offer the next step */}
            {error && (
              <div className="mt-4 rounded-xl border border-line bg-bg p-5 text-sm text-fg">
                <p>{error.text}</p>
                {error.offerReplay && (
                  <div className="mt-3">
                    <button onClick={playReplay} className={buttonSecondaryClass}>
                      Watch the recorded run
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* replay finished note */}
            {replayActive && REPLAY_RUN.recorded && replayIdx >= REPLAY_RUN.steps.length - 1 && (
              <p className="mt-3 text-xs text-muted">
                Replay finished. Start a new demo to run the story live on BSC testnet.
              </p>
            )}

            {/* replay not yet recorded: honest one-liner */}
            {!REPLAY_RUN.recorded && !replayActive && (
              <p className="mt-4 text-xs text-muted">
                The recorded run is captured during the first scripted testnet run. Until then, the live demo above is
                the real thing.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
