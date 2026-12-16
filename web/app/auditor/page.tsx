"use client";

// Cairn auditor screen: decrypt the running total (and the cap) for an asset.
import { useCallback, useState } from "react";
import { Field, Panel, Result, SectionLabel, Stat, buttonClass, inputClass, Spinner } from "@/components/ui";
import { RoleGate } from "@/components/RoleGate";
import { useWallet } from "@/lib/wallet-context";
import { cairn, cairnAbi, friendlyError, readView } from "@/lib/cairn";
import { recallAsset, shortAddress, DEPLOY_RECORDS } from "@/lib/config";
import { decryptHandles, getPublicClient, getZamaSdk } from "@/lib/zama";
import type { Address } from "viem";

type Phase = "idle" | "decrypting" | "done" | "error";

interface Totals {
  total: bigint | null;
  cap: bigint | null;
}

function AuditorScreen() {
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
    if (!assetId) {
      setError("Enter the asset id (get it from the asset owner).");
      setPhase("error");
      return;
    }
    try {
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
      const [total, cap] = await decryptHandles(sdk, [totalHandle, capHandle], contract);
      setTotals({
        total: typeof total === "bigint" ? total : null,
        cap: typeof cap === "bigint" ? cap : null,
      });
      setPhase("done");
    } catch (err) {
      setError(friendlyError(err));
      setPhase("error");
    }
  }

  function useLastAsset() {
    setAssetId(recallAsset());
    setTotals(null);
    setRegistered(null);
    setError("");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="pt-2">
        <SectionLabel>Role: auditor</SectionLabel>
        <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Decrypt the running total</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          The auditor (set at deployment) can decrypt the total pledged against an asset and its cap. You still never
          see individual lenders&apos; amounts or identities — the contract only ever reveals the aggregate to you.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          This screen is gated: only the auditor wallet {shortAddress(DEPLOY_RECORDS.auditor)} can decrypt here.
        </p>
      </header>

      <Panel title="Asset totals">
        <Field label="Asset id">
          <div className="flex flex-wrap gap-2">
            <input
              className={inputClass + " min-w-0 flex-1"}
              placeholder="0x…"
              value={assetId}
              onChange={(e) => setAssetId(e.target.value.trim())}
            />
            <button
              type="button"
              onClick={useLastAsset}
              className="shrink-0 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-medium text-slate-300 hover:bg-white/10"
            >
              Use last
            </button>
          </div>
        </Field>
        <button className={buttonClass} disabled={phase === "decrypting" || !account} onClick={() => void decrypt()}>
          {phase === "decrypting" ? <Spinner label="Decrypting via Zama relayer…" /> : "Decrypt total"}
        </button>
      </Panel>

      {registered === false && (
        <Result tone="bad" title="Unknown asset">
          This asset id is not registered on this deployment. Double-check it with the attester.
        </Result>
      )}
      {phase === "done" && registered === true && totals && (
        <Result tone="info" title="Decrypted (auditor only)">
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Total pledged" value={totals.total !== null ? String(totals.total) : "—"} />
            <Stat label="Value cap" value={totals.cap !== null ? String(totals.cap) : "—"} />
          </div>
          {totals.total !== null && totals.cap !== null && totals.total > totals.cap && (
            <p className="mt-3">The total exceeds the cap — this should be impossible; please investigate.</p>
          )}
          <p className="mt-3 text-xs text-slate-400">
            You see the aggregate only. Individual lenders&apos; pledges and decisions stay encrypted for you too.
          </p>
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

export default function AuditorPage() {
  const { account } = useWallet();

  const allowedWhen = useCallback(async (me: Address) => {
    const { readView } = await import("@/lib/cairn");
    const onChain = await readView<string>("auditor");
    return me.toLowerCase() === onChain.toLowerCase();
  }, []);

  return (
    <RoleGate role="auditor" allowedWhen={allowedWhen}>
      <AuditorScreen key={account ?? "none"} />
    </RoleGate>
  );
}
