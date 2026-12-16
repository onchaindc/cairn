"use client";

// Cairn lender screen: pledge an encrypted amount, decrypt your own accept/reject.
import { useEffect, useState } from "react";
import {
  ErrorBox,
  Field,
  Panel,
  RoleNav,
  SectionLabel,
  TxLink,
  buttonClass,
  buttonSecondaryClass,
  inputClass,
  Spinner,
} from "@/components/ui";
import { PaperResult } from "@/components/PaperResult";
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
      setError("Enter the asset id. You get it from the asset owner.");
      setPhase("error");
      return;
    }
    if (!/^[0-9]+$/.test(amount)) {
      setError("Enter a whole-number amount, for example 60.");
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
        <SectionLabel>Wallet mode</SectionLabel>
        <h1 className="mt-2 font-heading text-2xl font-semibold text-fg sm:text-3xl">Pledge encrypted collateral</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Your amount is encrypted in your browser. The contract checks{" "}
          <span className="font-mono text-fg">total + amount &le; cap</span> on ciphertexts and accepts only what fits.
          Only you can decrypt the decision and your own amounts. Other lenders never see them.
        </p>
      </header>

      <RoleNav />

      <Panel title="Asset" numbered="1">
        <Field label="Asset id" hint="Get it from the asset owner or attester.">
          <div className="flex flex-wrap gap-2">
            <input
              className={inputClass + " min-w-0 flex-1"}
              placeholder="0x..."
              value={assetId}
              onChange={(e) => setAssetId(e.target.value.trim())}
            />
            <button
              type="button"
              onClick={() => void checkAsset()}
              disabled={busy}
              className="min-h-[44px] shrink-0 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-fg hover:border-muted/50 disabled:opacity-50"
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
          <ErrorBox title="Unknown asset">
            <p>
              This asset id is not registered on this deployment. Check it with the attester, then try again.
            </p>
          </ErrorBox>
        )}
        {registered === true && (
          <PaperResult verdict="plain" title="Asset registered">
            <p>
              You can pledge. Each attempt includes a {ATTEMPT_FEE_BNB} tBNB fee and consumes one of your{" "}
              {MAX_ATTEMPTS} attempts on this asset.
            </p>
          </PaperResult>
        )}
      </Panel>

      <Panel title="Pledge" numbered="2">
        <Field
          label="Pledge amount (encrypted)"
          hint="Whole units. The attester and other lenders never learn it. Only you can decrypt the outcome."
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
                    ? "Encrypting amount..."
                    : phase === "sending"
                      ? "Sending pledge..."
                      : "Decrypting your decision..."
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
          <p className="text-sm text-muted">
            Attempts left on this asset: <b className="text-fg">{String(attemptsLeft)}</b> of {MAX_ATTEMPTS}. Releasing
            a pledge does not reset attempts.
          </p>
        )}
      </Panel>

      <Panel
        title="Release"
        numbered="3"
        subtitle="Releasing returns your cumulative pledge to zero and frees the room for other lenders."
      >
        <button className={buttonSecondaryClass} disabled={busy || !account || !assetId} onClick={() => void release()}>
          {phase === "sendingRelease" ? <Spinner label="Sending release..." /> : "Release my pledge on this asset"}
        </button>
        {releasedTx && (
          <PaperResult verdict="plain" title="Pledge released" tx={releasedTx}>
            <p>Your cumulative pledge was returned to zero and the room is free again.</p>
          </PaperResult>
        )}
      </Panel>

      {decision && (
        <PaperResult
          verdict={decision.kind === "rejected" ? "rejected" : decision.kind === "accepted" ? "accepted" : "plain"}
          title={
            decision.kind === "accepted"
              ? "Pledge accepted"
              : decision.kind === "zero"
                ? "Zero-amount pledge recorded"
                : "Pledge rejected"
          }
          tx={decision.tx}
        >
          {decision.kind === "accepted" && (
            <p>
              The contract accepted your pledge. Accepted amount: <b>{String(decision.acceptedAmount)}</b>. No one else
              learned your amount or the decision.
            </p>
          )}
          {decision.kind === "zero" && <p>A zero-amount pledge is a no-op that still consumed one attempt.</p>}
          {decision.kind === "rejected" && (
            <p>
              The pledge exceeds the remaining room under the encrypted cap, so nothing was accepted and nothing moved.
              You learned nothing about other lenders. That is the design.
            </p>
          )}
        </PaperResult>
      )}
      {error && (
        <ErrorBox title="Action failed">
          <p>{error}</p>
        </ErrorBox>
      )}

      <Panel title="Privacy on this screen" subtitle="What you can and cannot see">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-bg p-4">
            <p className="text-xs uppercase tracking-wider text-muted">Your decision</p>
            <p className="mt-1 text-lg text-fg">Decryptable, yours only</p>
          </div>
          <div className="rounded-xl border border-line bg-bg p-4">
            <p className="text-xs uppercase tracking-wider text-muted">Other lenders&apos; amounts</p>
            <p className="mt-1 text-lg text-fg">Never visible</p>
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
    <RoleGate role="lender" does="The lender pledges an encrypted amount and alone learns accept or reject.">
      <LenderScreen key={account ?? "none"} />
    </RoleGate>
  );
}
