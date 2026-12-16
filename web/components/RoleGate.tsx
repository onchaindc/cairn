"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@/lib/useWallet";
import { isCairnConfigured } from "@/lib/config";
import { NotConnected } from "@/components/ui";

export function RoleGate({
  role,
  allowedWhen,
  children,
}: {
  role: string;
  /** returns true when the connected account may act as this role */
  allowedWhen?: (me: string) => Promise<boolean>;
  children: React.ReactNode;
}) {
  const { account, chainOk } = useWallet();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    setAllowed(null);
    if (!account || !allowedWhen) return;
    void allowedWhen(account).then(setAllowed);
  }, [account, allowedWhen]);

  if (!isCairnConfigured()) {
    return (
      <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-5 text-sm text-amber-200">
        The Cairn contract address is not configured for this deployment yet. Set
        <code className="mx-1 rounded bg-black/30 px-1.5 py-0.5 font-mono text-xs">NEXT_PUBLIC_CAIRN_ADDRESS</code>
        (see web/.env.example) and redeploy.
      </div>
    );
  }
  if (!account) return <NotConnected role={role} />;
  if (!chainOk) {
    return (
      <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-5 text-sm text-amber-200">
        Your wallet is on the wrong network. Switch to BNB Smart Chain testnet (chain 97) using the button in the
        header.
      </div>
    );
  }
  if (allowed === false) {
    return (
      <div className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-5 text-sm text-rose-200">
        The connected account is not the {role} of this Cairn deployment.
      </div>
    );
  }
  if (allowed === null) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm text-slate-400">
        Checking role permissions…
      </div>
    );
  }
  return <>{children}</>;
}
