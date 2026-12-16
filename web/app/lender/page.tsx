"use client";

// Cairn lender screen: pledge an encrypted amount, decrypt your own accept/reject.
import { useState } from "react";
import { Field, Panel, Result, TxLink, buttonClass, inputClass, Spinner } from "@/components/ui";
import { useWallet } from "@/lib/useWallet";
import { cairn, cairnAbi, friendlyError, readView, sendTx } from "@/lib/cairn";
import { decryptHandle, getPublicClient, getZamaSdk, getWalletClient } from "@/lib/zama";
import type { Address } from "viem";

type Phase = "idle" | "encrypting" | "sending" | "decrypting" | "done" | "error";

interface Outcome {
  accepted: boolean;
  acceptedAmount: bigint;
  pledgedSoFar: bigint;
  attemptsLeft: bigint;
  tx: `0x${string}`;
}

export default function LenderPage() {
  const { account } = useWallet();
  const [assetId, setAssetId] = useState("");
  const [amount, setAmount] = useState("60");
  const [phase, setPhase] = useState<Phase>("idle");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [error, setError] = useState("");
  const [registered, setRegistered] = useState<boolean | null>(null);

  const busy = phase !== "idle" && phase !== "done" && phase !== "error";

  async function checkAsset() {
    if (!assetId) return;
    setRegistered(await readView<boolean>("isRegistered", [assetId as `0x${string}`]));
  }

  async function pledge() {
    if (!account) return;
    setError("");
    setOutcome(null);
    try {
      const value = BigInt(amount);
      if (value < 0n) throw new Error("Amount must be non-negative.");
      if (!assetId) throw new Error("Enter the asset id.");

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
      const [decisionHandle, acceptedHandle, pledgedHandle, attemptsLeft] = await Promise.all([
        pc.readContract({ address: contract, abi: cairnAbi, functionName: "getLastDecision", args: [id, me] }),
        pc.readContract({ address: contract, abi: cairnAbi, functionName: "getLastAccepted", args: [id, me] }),
        pc.readContract({ address: contract, abi: cairnAbi, functionName: "getPledged", args: [id, me] }),
        pc.readContract({ address: contract, abi: cairnAbi, functionName: "attemptsLeft", args: [id, me] }),
      ]);
      const decrypted = await sdk.decryption.decryptValues([
        { encryptedValue: decisionHandle as `0x${string}`, contractAddress: contract },
        { encryptedValue: acceptedHandle as `0x${string}`, contractAddress: contract },
        { encryptedValue: pledgedHandle as `0x${string}`, contractAddress: contract },
      ]);
      const accepted = decrypted[decisionHandle as `0x${string}`] === true;
      setOutcome({
        accepted,
        acceptedAmount: (decrypted[acceptedHandle as `0x${string}`] as bigint) ?? 0n,
        pledgedSoFar: decrypted[pledgedHandle as `0x${string}`] as bigint,
        attemptsLeft: attemptsLeft as bigint,
        tx,
      });
      setPhase("done");
    } catch (err) {
      setError(friendlyError(err));
      setPhase("error");
    }
  }

  async function release() {
    if (!account) return;
    setError("");
    setOutcome(null);
    try {
      setPhase("sending");
      const tx = await sendTx(
        getWalletClient(account as Address),
        account as Address,
        "releasePledge",
        [assetId as `0x${string}`],
      );
      setOutcome({ accepted: true, acceptedAmount: 0n, pledgedSoFar: 0n, attemptsLeft: -1n, tx });
      setPhase("done");
    } catch (err) {
      setError(friendlyError(err));
      setPhase("error");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="pt-4">
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Lender — pledge encrypted collateral</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Your amount is encrypted in your browser. The contract homomorphically checks{" "}
          <span className="font-mono text-slate-300">total + amount ≤ cap</span> and accepts only what fits. Only you
          can decrypt the decision and your own amounts — other lenders never see them.
        </p>
      </header>

      <Panel title="Pledge">
        <Field label="Asset id" hint="Get it from the asset owner/attester.">
          <div className="flex gap-2">
            <input className={inputClass} placeholder="0x…" value={assetId} onChange={(e) => setAssetId(e.target.value)} />
            <button
              type="button"
              onClick={() => void checkAsset()}
              className="shrink-0 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-medium text-slate-300 hover:bg-white/10"
            >
              Check
            </button>
          </div>
        </Field>
        {registered === false && (
          <Result tone="bad" title="Unknown asset">
            This asset id is not registered on this deployment.
          </Result>
        )}
        {registered === true && (
          <Result tone="info" title="Asset registered">
            You can pledge. Each attempt includes a 0.001 BNB fee and consumes one of your 5 attempts on this asset.
          </Result>
        )}
        <Field label="Pledge amount (encrypted)" hint="Whole units. The asset owner never learns it; only you can decrypt the outcome.">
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
            {busy ? (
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
              "Pledge"
            )}
          </button>
          <button
            className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 disabled:opacity-50"
            disabled={busy || !account || !assetId}
            onClick={() => void release()}
          >
            Release my pledge
          </button>
        </div>
      </Panel>

      {phase === "done" && outcome && (
        <Result tone={outcome.accepted ? "ok" : "bad"} title={outcome.accepted ? "Pledge accepted" : "Pledge rejected"}>
          {outcome.accepted ? (
            <>
              The contract accepted your pledge. Accepted amount: <b>{String(outcome.acceptedAmount)}</b>.
              {outcome.pledgedSoFar !== undefined && outcome.pledgedSoFar >= 0n && (
                <>
                  {" "}
                  Your cumulative pledge on this asset: <b>{String(outcome.pledgedSoFar)}</b>.
                </>
              )}
            </>
          ) : (
            <>
              The pledge exceeds the remaining room under the encrypted cap, so nothing was accepted. You learned
              nothing about other lenders — by design.
            </>
          )}
          {outcome.attemptsLeft >= 0n && (
            <p className="mt-1">
              Attempts left on this asset: <b>{String(outcome.attemptsLeft)}</b>
            </p>
          )}
          <div className="mt-2">
            <TxLink hash={outcome.tx} />
          </div>
        </Result>
      )}
      {phase === "error" && error && (
        <Result tone="bad" title="Pledge failed">
          {error}
        </Result>
      )}
    </div>
  );
}
