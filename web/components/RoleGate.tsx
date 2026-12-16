"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
      <div className="rounded-xl border border-line bg-surface p-5 text-sm text-fg">
        <p>The Cairn contract address is not configured for this deployment.</p>
        <p className="mt-1 text-muted">
          Set NEXT_PUBLIC_CAIRN_ADDRESS and rebuild. Meanwhile, the live demo on the home page works without a wallet.
        </p>
        <div className="mt-3">
          <Link href="/" className={buttonSecondaryClass}>
            Try the live demo
          </Link>
        </div>
      </div>
    );
  }
  if (!account) return <NotConnected role={role} does={does} />;
  if (!chainOk) {
    return (
      <div className="rounded-xl border border-line bg-surface p-5 text-sm text-fg">
        <p>Your wallet is on the wrong network. Cairn runs on BNB Smart Chain testnet, chain 97.</p>
        <button onClick={() => void switchChain()} className={buttonSecondaryClass + " mt-3"}>
          Switch network
        </button>
      </div>
    );
  }
  if (allowed === false) {
    return (
      <div className="rounded-xl border border-line bg-surface p-5 text-sm text-fg">
        <p>The connected account is not the {role} of this Cairn deployment.</p>
        <p className="mt-1 text-muted">Switch to the {role} wallet to use this screen.</p>
        <div className="mt-3">
          <Link href="/" className={buttonSecondaryClass}>
            Try the live demo
          </Link>
        </div>
      </div>
    );
  }
  if (allowed === null && allowedWhen) {
    return (
      <div className="rounded-xl border border-line bg-surface p-5 text-sm text-muted">
        Checking role permissions...
      </div>
    );
  }
  return <>{children}</>;
}
