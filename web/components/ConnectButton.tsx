"use client";

// Header wallet controls. Two connect affordances — WalletConnect (primary)
// and the injected browser wallet — side by side, in normal flow. No dropdowns,
// no overlays, no animation. After connecting: kind chip, address link,
// optional network-switch prompt, and a disconnect button.
import { useWallet } from "@/lib/wallet-context";
import { shortAddress } from "@/lib/config";

const baseBtn =
  "shrink-0 rounded-xl px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export function ConnectButton() {
  const { account, walletKind, chainOk, connectingKind, connect, disconnect, switchChain } = useWallet();

  if (!account) {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <button
          onClick={() => void connect("injected")}
          disabled={connectingKind !== null}
          className={`${baseBtn} border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10`}
          title="Connect a browser wallet (MetaMask, Binance Wallet)"
        >
          {connectingKind === "injected" ? "Connecting…" : "Browser wallet"}
        </button>
        <button
          onClick={() => void connect("walletconnect")}
          disabled={connectingKind !== null}
          className={`${baseBtn} bg-emerald-500 text-[#060a0f] hover:bg-emerald-400`}
          title="Connect any mobile wallet by scanning the WalletConnect QR code"
        >
          {connectingKind === "walletconnect" ? "Opening…" : "WalletConnect"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      {!chainOk && (
        <button
          onClick={() => void switchChain()}
          className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs font-medium text-amber-300 hover:bg-amber-400/20"
          title="Switch your wallet to BNB Smart Chain testnet"
        >
          Wrong network — switch
        </button>
      )}
      {walletKind === "walletconnect" && (
        <span className="hidden rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-emerald-300 sm:inline">
          WC
        </span>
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
      <button
        onClick={() => void disconnect()}
        className="rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-slate-400 hover:bg-white/5 hover:text-white"
        title="Disconnect the wallet"
      >
        Disconnect
      </button>
    </div>
  );
}
