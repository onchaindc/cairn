"use client";

// Cairn lender screen: pledge an encrypted amount, decrypt your own accept/reject.
import { useEffect, useState } from "react";
import {
  Field,
  Panel,
  Result,
  SectionLabel,
  TxLink,
  buttonClass,
  buttonSecondaryClass,
  inputClass,
  Spinner,
} from "@/components/ui";
import { RoleGate } from "@/components/RoleGate";
import { useWallet } from "@/lib/wallet-context";
import { cairn, cairnAbi, friendlyError, readView, sendTx } from "@/lib/cairn";
import { ATTEMPT_FEE_BNB, MAX_ATTEMPTS, recallAsset, shortAddress } from "@/lib/config";
import { decryptHandles, getPublicClient, getZamaSdk, getWalletClient } from "@/lib/zama";
import type { Address } from "viem";

type Phase = "idle" | "encrypting" | "sending" | "decrypting" | "sendingRelease" | "error";

interface Decision {
  kind: "accepted" | "rejected" | "zero";
  acceptedAmount: bigint;
  tx: `0x${string}`;
}

function LenderScreen() {
  const { account } = useWallet();
  const [assetId, setAssetId] = useState("");
  const [amount, setAmount] = useState("60");
  const [phase, setPhase] = useState<Phase>("idle");
  const [decision, setDecision] = useState<Decision | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState<bigint | null>(null);
  const [releasedTx, setReleasedTx] = useState<`0x${string}` | null>(null);
  const [error, setError] = useState("");
  const [registered, setRegistered] = useState<boolean | null>(null);
  const [lastAsset, setLastAsset] = useState("");

  useEffect(() => {
    setLastAsset(recallAsset());
  }, []);

  const busy =
    phase === "encrypting" || phase === "sending" || phase === "decrypting" || phase === "sendingRelease";

  async function checkAsset() {
    setError("");
    if (!assetId) {
      setError("Paste an asset id first.");
      setRegistered(null);
      return;
    }
    try {
      setRegistered(await readView<boolean>("isRegistered", [assetId as `0x${string}`]));
    } catch (err) {
      setError(friendlyError(err));
      setRegistered(null);
    }
  }

  function useLastAsset() {
    setAssetId(lastAsset);
    setRegistered(null);
    setDecision(null);
    setReleasedTx(null);
    setError("");
  }

  async function pledge() {
    if (!account) return;
    setError("");
    setDecision(null);
    setReleasedTx(null);
    if (!assetId) {
      setError("Enter the asset id (get it from the asset owner).");
      setPhase("error");
      return;
    }
    if (!/^[0-9]+$/.test(amount)) {
      setError("Enter a whole-number amount (e.g. 60).");
      setPhase("error");
      return;
    }
    try {
      const value = BigInt(amount);
      const contract = cairn();
      const fee = await readView<bigint>("ATTEMPT_FEE");

      setPhase("encrypting");
      const sdk = await getZamaSdk(account);
      const { encryptedValues, inputProof } = await sdk.encrypt({
        values: [{ value, type: "euint64" }],
        contractAddress: contract,
        userAddress: account as Address,
      });

      setPhase("sending");
      const tx = await sendTx(
        getWalletClient(account as Address),
        account as Address,
        "pledge",
        [assetId as `0x${string}`, encryptedValues[0], inputProof],
        fee,
      );

      setPhase("decrypting");
      const pc = getPublicClient();
      const me = account as Address;
      const id = assetId as `0x${string}`;
      const [decisionHandle, acceptedHandle] = await Promise.all([
        pc.readContract({ address: contract, abi: cairnAbi, functionName: "getLastDecision", args: [id, me] }),
        pc.readContract({ address: contract, abi: cairnAbi, functionName: "getLastAccepted", args: [id, me] }),
      ]);
      const [decided, acceptedAmount] = await decryptHandles(sdk, [decisionHandle, acceptedHandle], contract);
      const accepted = decided === true;
      const amt = typeof acceptedAmount === "bigint" ? acceptedAmount : 0n;
      setDecision({ kind: !accepted || amt === 0n ? (accepted ? "zero" : "rejected") : "accepted", acceptedAmount: amt, tx });
      setPhase("idle");
      void refreshAttempts();
    } catch (err) {
      setError(friendlyError(err));
      setPhase("error");
    }
  }

  async function refreshAttempts() {
    if (!account || !assetId) return;
    try {
      const pc = getPublicClient();
      const left = await pc.readContract({
        address: cairn(),
        abi: cairnAbi,
        functionName: "attemptsLeft",
        args: [assetId as `0x${string}`, account as Address],
      });
      setAttemptsLeft(left as bigint);
    } catch {
      setAttemptsLeft(null);
    }
  }

  async function release() {
    if (!account) return;
    setError("");
    setDecision(null);
    if (!assetId) {
      setError("Enter the asset id you pledged against.");
      setPhase("error");
      return;
    }
    try {
      setPhase("sendingRelease");
      const tx = await sendTx(
        getWalletClient(account as Address),
        account as Address,
        "releasePledge",
        [assetId as `0x${string}`],
      );
      setReleasedTx(tx);
      setPhase("idle");
      void refreshAttempts();
    } catch (err) {
      setError(friendlyError(err));
      setPhase("error");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="pt-2">
        <SectionLabel>Role: lender</SectionLabel>
        <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Pledge encrypted collateral</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Your amount is encrypted in your browser. The contract homomorphically checks{" "}
          <span className="font-mono text-slate-300">total + amount ≤ cap</span> and accepts only what fits. Only you
          can decrypt the decision and your own amounts — other lenders never see them.
        </p>
      </header>

      <Panel title="Asset" numbered="1">
        <Field label="Asset id" hint="Get it from the asset owner/attester.">
          <div className="flex flex-wrap gap-2">
            <input
              className={inputClass + " min-w-0 flex-1"}
              placeholder="0x…"
              value={assetId}
              onChange={(e) => setAssetId(e.target.value.trim())}
            />
            <button
              type="button"
              onClick={() => void checkAsset()}
              disabled={busy}
              className="shrink-0 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-medium text-slate-300 hover:bg-white/10 disabled:opacity-50"
            >
              Check
            </button>
          </div>
        </Field>
        {lastAsset && !assetId && (
          <button type="button" onClick={useLastAsset} className={buttonSecondaryClass}>
            Use last registered asset ({shortAddress(lastAsset)})
          </button>
        )}
        {registered === false && (
          <Result tone="bad" title="Unknown asset">
            This asset id is not registered on this deployment. Double-check it with the attester.
          </Result>
        )}
        {registered === true && (
          <Result tone="info" title="Asset registered">
            You can pledge. Each attempt includes a {ATTEMPT_FEE_BNB} tBNB fee and consumes one of your{" "}
            {MAX_ATTEMPTS} attempts on this asset.
          </Result>
        )}
      </Panel>

      <Panel title="Pledge" numbered="2">
        <Field
          label="Pledge amount (encrypted)"
          hint="Whole units. The attester and other lenders never learn it; only you can decrypt the outcome."
        >
          <input
            className={inputClass}
            inputMode="numeric"
            placeholder="60"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))}
          />
        </Field>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button className={buttonClass} disabled={busy || !account} onClick={() => void pledge()}>
            {busy && phase !== "sendingRelease" ? (
              <Spinner
                label={
                  phase === "encrypting"
                    ? "Encrypting amount…"
                    : phase === "sending"
                      ? "Sending pledge…"
                      : "Decrypting your decision…"
                }
              />
            ) : (
              `Pledge (fee ${ATTEMPT_FEE_BNB} tBNB)`
            )}
          </button>
          <button className={buttonSecondaryClass} disabled={busy || !account} onClick={() => void refreshAttempts()}>
            Show attempts left
          </button>
        </div>
        {attemptsLeft !== null && (
          <p className="text-sm text-slate-400">
            Attempts left on this asset: <b className="text-slate-200">{String(attemptsLeft)}</b> of {MAX_ATTEMPTS}.
            Attempts are not reset by releasing.
          </p>
        )}
      </Panel>

      <Panel
        title="Release"
        numbered="3"
        subtitle="Freeing your pledge returns your cumulative pledge to zero and lets other lenders use the room again."
      >
        <button className={buttonSecondaryClass} disabled={busy || !account || !assetId} onClick={() => void release()}>
          {phase === "sendingRelease" ? <Spinner label="Sending release…" /> : "Release my pledge on this asset"}
        </button>
        {releasedTx && (
          <Result tone="info" title="Pledge released">
            Your cumulative pledge was returned to zero and the room is free again.
            <div className="mt-2">
              <TxLink hash={releasedTx} />
            </div>
          </Result>
        )}
      </Panel>

      {decision && (
        <Result
          tone={decision.kind === "accepted" ? "ok" : decision.kind === "zero" ? "info" : "bad"}
          title={
            decision.kind === "accepted"
              ? "Pledge accepted"
              : decision.kind === "zero"
                ? "Zero-amount pledge recorded"
                : "Pledge rejected"
          }
        >
          {decision.kind === "accepted" && (
            <>
              The contract accepted your pledge. Accepted amount: <b>{String(decision.acceptedAmount)}</b>. No one else
              learned your amount or the decision.
            </>
          )}
          {decision.kind === "zero" && <>A zero-amount pledge is a no-op that still consumed one attempt.</>}
          {decision.kind === "rejected" && (
            <>
              The pledge exceeds the remaining room under the encrypted cap, so nothing was accepted and nothing moved.
              You learned nothing about other lenders — by design.
            </>
          )}
          <div className="mt-2">
            <TxLink hash={decision.tx} />
          </div>
        </Result>
      )}
      {error && (
        <Result tone="bad" title="Action failed">
          {error}
        </Result>
      )}

      <Panel title="Privacy on this screen" subtitle="What you can and cannot see">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-black/30 p-4">
            <p className="text-xs uppercase tracking-wider text-slate-500">Your decision</p>
            <p className="mt-1 text-xl text-white">Decryptable — yours only</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/30 p-4">
            <p className="text-xs uppercase tracking-wider text-slate-500">Other lenders&apos; amounts</p>
            <p className="mt-1 text-xl text-white">Never visible</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}

export default function LenderPage() {
  const { account } = useWallet();
  // Any connected wallet on the right chain may pledge — no role check needed.
  return (
    <RoleGate role="lender">
      <LenderScreen key={account ?? "none"} />
    </RoleGate>
  );
}
