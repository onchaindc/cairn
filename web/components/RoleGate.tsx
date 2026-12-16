"use client";

import { useEffect, useState } from "react";
import type { Address } from "viem";
import { useWallet } from "@/lib/wallet-context";
import { isCairnConfigured } from "@/lib/config";
import { NotConnected, buttonSecondaryClass } from "@/components/ui";

/**
 * Gates a role screen. `allowedWhen` is an async check against the contract
 * (e.g. connected account == attester). Lender screens pass no check: any
 * connected wallet on the right chain may pledge.
 */
export function RoleGate({
  role,
  allowedWhen,
  children,
}: {
  role: string;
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
      <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-5 text-sm text-amber-200">
        The Cairn contract address is not configured for this deployment. Set
        <code className="mx-1 rounded bg-black/30 px-1.5 py-0.5 font-mono text-xs">NEXT_PUBLIC_CAIRN_ADDRESS</code>
        and rebuild.
      </div>
    );
  }
  if (!account) return <NotConnected role={role} />;
  if (!chainOk) {
    return (
      <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-5 text-sm text-amber-200">
        <p>Your wallet is on the wrong network. Switch to BNB Smart Chain testnet (chain 97).</p>
        <button onClick={() => void switchChain()} className={buttonSecondaryClass + " mt-3"}>
          Switch network
        </button>
      </div>
    );
  }
  if (allowed === false) {
    return (
      <div className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-5 text-sm text-rose-200">
        The connected account is not the {role} of this Cairn deployment. Switch to the {role} wallet to use this
        screen.
      </div>
    );
  }
  if (allowed === null && allowedWhen) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm text-slate-400">
        Checking role permissions…
      </div>
    );
  }
  return <>{children}</>;
}
