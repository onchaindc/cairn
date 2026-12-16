"use client";

// Cairn auditor screen: decrypt the running total (and the cap) for an asset.
import { useCallback, useState } from "react";
import { ErrorBox, Field, Panel, RoleNav, SectionLabel, buttonClass, inputClass, Spinner } from "@/components/ui";
import { PaperResult } from "@/components/PaperResult";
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
      setError("Enter the asset id. You get it from the asset owner.");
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
        <SectionLabel>Wallet mode</SectionLabel>
        <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-fg sm:text-4xl">Decrypt the running total</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The auditor, set at deployment, can decrypt the total pledged against an asset and its cap. Individual
          lenders&apos; amounts and identities stay hidden from the auditor too. The contract only ever reveals the
          aggregate.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Only the auditor wallet {shortAddress(DEPLOY_RECORDS.auditor)} can decrypt here.
        </p>
      </header>

      <RoleNav />

      <Panel title="Asset totals">
        <Field label="Asset id">
          <div className="flex flex-wrap gap-2">
            <input
              className={inputClass + " min-w-0 flex-1"}
              placeholder="0x..."
              value={assetId}
              onChange={(e) => setAssetId(e.target.value.trim())}
            />
            <button
              type="button"
              onClick={useLastAsset}
              className="min-h-[44px] shrink-0 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-fg hover:border-muted/50"
            >
              Use last asset
            </button>
          </div>
        </Field>
        <button className={buttonClass} disabled={phase === "decrypting" || !account} onClick={() => void decrypt()}>
          {phase === "decrypting" ? <Spinner label="Decrypting via the Zama relayer..." /> : "Decrypt total"}
        </button>
      </Panel>

      {registered === false && (
        <ErrorBox title="Unknown asset">
          <p>This asset id is not registered on this deployment. Check it with the attester, then try again.</p>
        </ErrorBox>
      )}
      {phase === "done" && registered === true && totals && (
        <PaperResult verdict="plain" eyebrow="Auditor view" title="Decrypted for the auditor only">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="font-mono text-[11px] tracking-[0.06em] text-ink/60">Total pledged</p>
              <p className="mt-1 font-mono text-4xl font-medium leading-none tracking-tight">
                {totals.total !== null ? String(totals.total) : "Unknown"}
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] tracking-[0.06em] text-ink/60">Value cap</p>
              <p className="mt-1 font-mono text-4xl font-medium leading-none tracking-tight">
                {totals.cap !== null ? String(totals.cap) : "Unknown"}
              </p>
            </div>
          </div>
          {totals.total !== null && totals.cap !== null && totals.total > totals.cap && (
            <p className="mt-3">The total exceeds the cap. This should be impossible; investigate before trusting totals.</p>
          )}
          <p className="mt-4 text-xs text-ink/60">
            You see the aggregate only. Individual pledges and decisions stay encrypted for you as well.
          </p>
        </PaperResult>
      )}
      {phase === "error" && error && (
        <ErrorBox title="Decryption failed">
          <p>{error}</p>
        </ErrorBox>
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
    <RoleGate role="auditor" does="The auditor decrypts the running total for an asset, without seeing individual pledges.">
      <AuditorScreen key={account ?? "none"} />
    </RoleGate>
  );
}
