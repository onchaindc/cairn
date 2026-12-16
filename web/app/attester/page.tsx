"use client";

// Cairn attester screen: register an asset with an encrypted value cap.
import { useCallback, useState } from "react";
import { CopyButton, ErrorBox, Field, Panel, RoleNav, SectionLabel, buttonClass, inputClass, Spinner } from "@/components/ui";
import { PaperResult } from "@/components/PaperResult";
import { RoleGate } from "@/components/RoleGate";
import { useWallet } from "@/lib/wallet-context";
import { friendlyError, randomAssetId, sendTx } from "@/lib/cairn";
import { ATTEMPT_FEE_BNB, CAIRN_ADDRESS, DEPLOY_RECORDS, MAX_ATTEMPTS, rememberAsset, shortAddress } from "@/lib/config";
import { encryptUint64, getZamaSdk, getWalletClient } from "@/lib/zama";
import type { Address } from "viem";

type Phase = "idle" | "encrypting" | "sending" | "done" | "error";

function AttesterScreen() {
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
    if (!assetId) {
      setError("Enter an asset id or click Generate.");
      setPhase("error");
      return;
    }
    if (!/^0x[0-9a-fA-F]{64}$/.test(assetId)) {
      setError("The asset id must be a 32-byte hex string starting with 0x. Use Generate to make one.");
      setPhase("error");
      return;
    }
    if (!/^[0-9]+$/.test(cap) || BigInt(cap || "0") <= 0n) {
      setError("Enter a positive whole-number cap, for example 100.");
      setPhase("error");
      return;
    }
    try {
      const capValue = BigInt(cap);
      setPhase("encrypting");
      const sdk = await getZamaSdk(account);
      const { encrypted, proof } = await encryptUint64(sdk, CAIRN_ADDRESS, account, capValue);

      setPhase("sending");
      const hash = await sendTx(getWalletClient(account as Address), account as Address, "registerAsset", [
        assetId as `0x${string}`,
        encrypted,
        proof,
      ]);
      rememberAsset(assetId);
      setTx(hash);
      setPhase("done");
    } catch (err) {
      setError(friendlyError(err));
      setPhase("error");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="pt-2">
        <SectionLabel>Wallet mode</SectionLabel>
        <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-fg sm:text-4xl">Register an asset</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The cap value is encrypted in your browser with Zama FHE and bound to this contract and your address. It stays
          unreadable on-chain. You and the auditor can decrypt it later.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Only the attester wallet {shortAddress(DEPLOY_RECORDS.attester)} can register assets.
        </p>
      </header>

      <RoleNav />

      <Panel title="New asset registration">
        <Field label="Asset id" hint="Any 32-byte id you control, for example a hash of the collateral documents.">
          <div className="flex gap-2">
            <input
              className={inputClass + " min-w-0 flex-1"}
              placeholder="0x..."
              value={assetId}
              onChange={(e) => setAssetId(e.target.value.trim())}
            />
            <button
              type="button"
              onClick={() => setAssetId(randomAssetId())}
              className="min-h-[44px] shrink-0 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-fg hover:border-muted/50"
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
              <Spinner label={phase === "encrypting" ? "Encrypting cap..." : "Sending registration..."} />
            ) : (
              "Register asset"
            )}
          </button>
          <span className="text-xs text-muted">Registering costs gas only. No approvals needed.</span>
        </div>
      </Panel>

      {phase === "done" && tx && assetId && (
        <PaperResult verdict="plain" eyebrow="Attester view" title="Asset registered" tx={tx}>
          <p>The encrypted cap is stored on-chain. Lenders can now pledge against it.</p>
          <div className="mt-3 border-t border-ink/20 pt-3">
            <p className="font-mono text-[11px] tracking-[0.06em] text-ink/60">
              Asset id to share with lenders
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="break-hex min-w-0 font-mono text-xs text-ink">{assetId}</code>
              <CopyButton value={assetId} tone="paper" />
            </div>
          </div>
          <p className="mt-2 text-xs text-ink/60">
            Saved in this browser. The Lender and Auditor screens offer it as the last asset.
          </p>
        </PaperResult>
      )}
      {phase === "error" && error && (
        <ErrorBox title="Registration failed">
          <p>{error}</p>
        </ErrorBox>
      )}

      <Panel title="Anti-probing policy" subtitle="Why pledging is metered">
        <p className="text-sm leading-relaxed text-muted">
          Each pledge attempt costs {ATTEMPT_FEE_BNB} tBNB and every lender gets at most{" "}
          <b className="text-fg">{MAX_ATTEMPTS} attempts</b> per asset. Without this, a lender could search for the
          remaining room by trying amounts. The threat model in the repository has the full analysis.
        </p>
      </Panel>
    </div>
  );
}

export default function AttesterPage() {
  const { account } = useWallet();

  const allowedWhen = useCallback(
    async (me: Address) => {
      const { readView } = await import("@/lib/cairn");
      const onChain = await readView<string>("attester");
      return me.toLowerCase() === onChain.toLowerCase();
    },
    [],
  );

  return (
    <RoleGate role="attester" does="The attester registers an asset and its encrypted value cap." allowedWhen={allowedWhen}>
      <AttesterScreen key={account ?? "none"} />
    </RoleGate>
  );
}
