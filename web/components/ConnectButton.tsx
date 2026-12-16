"use client";

import { useWallet } from "@/lib/wallet-context";
import { shortAddress } from "@/lib/config";

export function ConnectButton() {
  const { account, chainOk, connecting, connect } = useWallet();

  if (!account) {
    return (
      <button
        onClick={() => void connect()}
        disabled={connecting}
        className="shrink-0 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-[#060a0f] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {connecting ? "Connecting…" : "Connect wallet"}
      </button>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      {!chainOk && (
        <button
          onClick={() => void connect()}
          className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs font-medium text-amber-300 hover:bg-amber-400/20"
          title="Switch your wallet to BNB Smart Chain testnet"
        >
          Wrong network — switch
        </button>
      )}
      <a
        href={`https://testnet.bnbchain.org/address/${account}`}
        target="_blank"
        rel="noreferrer"
        className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-mono text-xs text-slate-300 hover:bg-white/10"
        title="View your address on the explorer"
      >
        {shortAddress(account)}
      </a>
    </div>
  );
}
