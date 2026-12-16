"use client";

// Cairn attester screen: register an asset with an encrypted value cap.
import { useState } from "react";
import { Field, Panel, Result, TxLink, buttonClass, inputClass, Spinner } from "@/components/ui";
import { useWallet } from "@/lib/useWallet";
import { friendlyError, randomAssetId, readView, sendTx } from "@/lib/cairn";
import { encryptUint64, getZamaSdk, getWalletClient } from "@/lib/zama";
import { ATTEMPT_FEE_WEI } from "@/lib/config";
import type { Address } from "viem";

type Phase = "idle" | "encrypting" | "sending" | "done" | "error";

export default function AttesterPage() {
  const { account } = useWallet();
  const [assetId, setAssetId] = useState("");
  const [cap, setCap] = useState("100");
  const [phase, setPhase] = useState<Phase>("idle");
  const [tx, setTx] = useState<`0x${string}` | null>(null);
  const [error, setError] = useState("");

  const busy = phase === "encrypting" || phase === "sending";

  async function register() {
    if (!account) return;
    setError("");
    setTx(null);
    try {
      const capValue = BigInt(cap);
      if (capValue <= 0n) throw new Error("Cap must be a positive number.");
      if (!assetId) throw new Error("Enter an asset id or generate one.");

      setPhase("encrypting");
      const sdk = await getZamaSdk(account);
      const { encrypted, proof } = await encryptUint64(sdk, process.env.NEXT_PUBLIC_CAIRN_ADDRESS ?? "", account, capValue);

      setPhase("sending");
      const hash = await sendTx(getWalletClient(account as Address), account as Address, "registerAsset", [
        assetId as `0x${string}`,
        encrypted,
        proof,
      ]);
      setTx(hash);
      setPhase("done");
    } catch (err) {
      setError(friendlyError(err));
      setPhase("error");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="pt-4">
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Attester — register an asset</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          The cap value is encrypted in your browser with Zama FHE and bound to this contract and your address. It
          stays encrypted on-chain: even lenders and the auditor cannot read it. You and the auditor can decrypt it
          later from a script.
        </p>
      </header>

      <Panel title="New asset registration">
        <Field label="Asset id" hint="Any 32-byte id you control, e.g. a hash of the collateral documents.">
          <div className="flex gap-2">
            <input
              className={inputClass}
              placeholder="0x…"
              value={assetId}
              onChange={(e) => setAssetId(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setAssetId(randomAssetId())}
              className="shrink-0 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-medium text-slate-300 hover:bg-white/10"
            >
              Generate
            </button>
          </div>
        </Field>
        <Field label="Value cap (encrypted)" hint="Whole units. Example: 100.">
          <input
            className={inputClass}
            inputMode="numeric"
            placeholder="100"
            value={cap}
            onChange={(e) => setCap(e.target.value.replace(/[^0-9]/g, ""))}
          />
        </Field>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button className={buttonClass} disabled={busy || !account} onClick={() => void register()}>
            {busy ? (
              <Spinner label={phase === "encrypting" ? "Encrypting cap…" : "Sending registration…"} />
            ) : (
              "Register asset"
            )}
          </button>
          <span className="text-xs text-slate-500">
            No approvals needed. Registering costs gas only.
          </span>
        </div>
      </Panel>

      {phase === "done" && tx && (
        <Result tone="ok" title="Asset registered">
          The encrypted cap is stored on-chain. Lenders can now pledge against it.
          <div className="mt-2">
            <TxLink hash={tx} />
          </div>
        </Result>
      )}
      {phase === "error" && error && (
        <Result tone="bad" title="Registration failed">
          {error}
        </Result>
      )}

      <Panel title="Anti-probing policy" subtitle="Why pledging is rate-limited and metered">
        <p className="text-sm leading-relaxed text-slate-400">
          Each pledge attempt costs a small fee ({Number(ATTEMPT_FEE_WEI) / 1e18} BNB) and every lender gets at most{" "}
          <b className="text-slate-200">5 attempts</b> per asset. Without this, a lender could binary-search the
          remaining room by trying amounts. See the repo&apos;s threat model for the full analysis.
        </p>
      </Panel>
    </div>
  );
}
