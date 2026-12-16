"use client";

// Cairn auditor screen: decrypt the running total (and the cap) for an asset.
import { useState } from "react";
import { Field, Panel, Result, buttonClass, inputClass, Spinner } from "@/components/ui";
import { useWallet } from "@/lib/useWallet";
import { friendlyError, readView, cairn } from "@/lib/cairn";
import { getPublicClient, getZamaSdk } from "@/lib/zama";
import { cairnAbi } from "@/lib/cairn";
import type { Address } from "viem";

type Phase = "idle" | "decrypting" | "done" | "error";

interface Totals {
  total: bigint;
  cap: bigint | null;
}

export default function AuditorPage() {
  const { account } = useWallet();
  const [assetId, setAssetId] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [totals, setTotals] = useState<Totals | null>(null);
  const [error, setError] = useState("");
  const [registered, setRegistered] = useState<boolean | null>(null);

  async function decrypt() {
    if (!account) return;
    setError("");
    setTotals(null);
    try {
      if (!assetId) throw new Error("Enter the asset id.");
      const contract = cairn();
      setPhase("decrypting");

      const reg = await readView<boolean>("isRegistered", [assetId as `0x${string}`]);
      setRegistered(reg);
      if (!reg) {
        setPhase("done");
        return;
      }

      const pc = getPublicClient();
      const id = assetId as `0x${string}`;
      const [totalHandle, capHandle] = await Promise.all([
        pc.readContract({ address: contract, abi: cairnAbi, functionName: "getTotalPledged", args: [id] }),
        pc.readContract({ address: contract, abi: cairnAbi, functionName: "getCap", args: [id] }),
      ]);
      const sdk = await getZamaSdk(account);
      const values = await sdk.decryption.decryptValues([
        { encryptedValue: totalHandle as `0x${string}`, contractAddress: contract },
        { encryptedValue: capHandle as `0x${string}`, contractAddress: contract },
      ]);
      setTotals({
        total: values[totalHandle as `0x${string}`] as bigint,
        cap: values[capHandle as `0x${string}`] as bigint,
      });
      setPhase("done");
    } catch (err) {
      setError(friendlyError(err));
      setPhase("error");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="pt-4">
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Auditor — decrypt the running total</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          The auditor (set at deployment) can decrypt the total pledged against an asset and its cap. You still never
          see individual lenders&apos; amounts or identities — the contract only ever reveals the aggregate to you.
        </p>
      </header>

      <Panel title="Asset totals">
        <Field label="Asset id">
          <input className={inputClass} placeholder="0x…" value={assetId} onChange={(e) => setAssetId(e.target.value)} />
        </Field>
        <button className={buttonClass} disabled={phase === "decrypting" || !account} onClick={() => void decrypt()}>
          {phase === "decrypting" ? <Spinner label="Decrypting via Zama relayer…" /> : "Decrypt total"}
        </button>
      </Panel>

      {registered === false && (
        <Result tone="bad" title="Unknown asset">
          This asset id is not registered on this deployment.
        </Result>
      )}
      {phase === "done" && totals && (
        <Result tone="info" title="Decrypted (auditor only)">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-black/30 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-500">Total pledged</p>
              <p className="mt-1 font-mono text-2xl text-white">{String(totals.total)}</p>
            </div>
            {totals.cap !== null && (
              <div className="rounded-xl border border-white/10 bg-black/30 p-4">
                <p className="text-xs uppercase tracking-wider text-slate-500">Value cap</p>
                <p className="mt-1 font-mono text-2xl text-white">{String(totals.cap)}</p>
              </div>
            )}
          </div>
          {totals.cap !== null && totals.total > totals.cap && (
            <p className="mt-3">The total exceeds the cap — this should be impossible; please investigate.</p>
          )}
        </Result>
      )}
      {phase === "error" && error && (
        <Result tone="bad" title="Decryption failed">
          {error}
        </Result>
      )}
    </div>
  );
}
