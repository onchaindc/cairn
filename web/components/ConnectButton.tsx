"use client";

// Top-bar wallet control. Logged out it is the single "Use my wallet" entry
// into wallet mode. Logged in it shows the connected address and keeps the
// network switch close at hand. WalletConnect and browser-wallet choices live
// in the wallet hub and on every role screen.
import Link from "next/link";
import { useWallet } from "@/lib/wallet-context";
import { shortAddress } from "@/lib/config";

export function ConnectButton() {
  const { account, chainOk, disconnect, switchChain } = useWallet();

  if (!account) {
    return (
      <Link
        href="/wallet"
        className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-gold px-4 text-sm font-semibold text-ink transition-colors hover:bg-gold/90"
      >
        Use my wallet
      </Link>
    );
  }

  return (
    <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
      {!chainOk && (
        <button
          type="button"
          onClick={() => void switchChain()}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-surface px-3 text-xs font-medium text-fg transition-colors hover:border-muted"
          title="Switch your wallet to BNB Smart Chain testnet"
        >
          Switch to BSC testnet
        </button>
      )}
      <Link
        href="/wallet"
        title="Open wallet mode"
        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-surface px-3 font-mono text-xs text-fg transition-colors hover:border-muted"
      >
        {shortAddress(account)}
      </Link>
      <button
        type="button"
        onClick={() => void disconnect()}
        className="inline-flex min-h-[44px] items-center justify-center px-2 text-xs font-medium text-muted transition-colors hover:text-fg"
        title="Disconnect the wallet"
      >
        Disconnect
      </button>
    </div>
  );
}
