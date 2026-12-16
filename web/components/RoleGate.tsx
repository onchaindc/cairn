"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Address } from "viem";
import { useWallet } from "@/lib/wallet-context";
import { isCairnConfigured } from "@/lib/config";
import { NotConnected, buttonClass, buttonSecondaryClass } from "@/components/ui";

function GatePanel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-line bg-surface p-5 sm:p-6">
      <h1 className="font-heading text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{title}</h1>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted">{children}</div>
    </div>
  );
}

/**
 * Gates a role screen. `allowedWhen` is an async check against the contract
 * (for example, connected account == attester). Lender screens pass no check:
 * any connected wallet on the right chain may pledge.
 */
export function RoleGate({
  role,
  does,
  allowedWhen,
  children,
}: {
  role: string;
  does: string;
  allowedWhen?: (me: Address) => Promise<boolean>;
  children: React.ReactNode;
}) {
  const { account, chainOk, switchChain } = useWallet();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    setAllowed(null);
    if (!account || !allowedWhen) return;
    let live = true;
    void allowedWhen(account)
      .then((ok) => {
        if (live) setAllowed(ok);
      })
      .catch(() => {
        if (live) setAllowed(false);
      });
    return () => {
      live = false;
    };
  }, [account, allowedWhen]);

  if (!isCairnConfigured()) {
    return (
      <GatePanel title="The registry is not configured">
        <p>This build has no Cairn contract address. Set NEXT_PUBLIC_CAIRN_ADDRESS and rebuild.</p>
        <p>The live demo works without a wallet.</p>
        <div className="pt-3">
          <Link href="/" className={buttonSecondaryClass}>
            Try the live demo
          </Link>
        </div>
      </GatePanel>
    );
  }
  if (!account) return <NotConnected role={role} does={does} />;
  if (!chainOk) {
    return (
      <GatePanel title="Switch to BSC testnet">
        <p>Your wallet is on another network. Cairn runs on BNB Smart Chain testnet, chain 97.</p>
        <div className="flex flex-col gap-3 pt-3 sm:flex-row">
          <button type="button" onClick={() => void switchChain()} className={buttonClass}>
            Switch to BSC testnet
          </button>
          <Link href="/" className={buttonSecondaryClass}>
            Try the live demo
          </Link>
        </div>
      </GatePanel>
    );
  }
  if (allowed === false) {
    const roleName = role.charAt(0).toUpperCase() + role.slice(1);
    return (
      <GatePanel title={`This wallet cannot act as ${roleName}`}>
        <p>The connected account is not the {role} for this deployment. Switch to the {role} wallet to use this screen.</p>
        <div className="pt-3">
          <Link href="/" className={buttonSecondaryClass}>
            Try the live demo
          </Link>
        </div>
      </GatePanel>
    );
  }
  if (allowed === null && allowedWhen) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-line bg-surface p-5 text-sm text-muted sm:p-6">
        Checking the role for this wallet...
      </div>
    );
  }
  return <>{children}</>;
}
