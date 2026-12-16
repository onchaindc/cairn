"use client";

// Header wallet controls. WalletConnect is the primary wallet infrastructure
// (owner directive); an injected browser wallet stays as the secondary path.
// Both controls sit side by side in normal flow: no dropdowns, no overlays,
// no animation. Connected state: kind chip, address link, network-switch
// prompt when needed, and a disconnect button.
import { useWallet } from "@/lib/wallet-context";
import { shortAddress } from "@/lib/config";

export function ConnectButton() {
  const { account, walletKind, chainOk, connectingKind, connect, disconnect, switchChain } = useWallet();

  if (!account) {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <button
          onClick={() => void connect("injected")}
          disabled={connectingKind !== null}
          className="min-h-[44px] shrink-0 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-medium text-fg hover:border-muted/50 disabled:cursor-not-allowed disabled:opacity-60"
          title="Connect a browser wallet (MetaMask, Binance Wallet)"
        >
          {connectingKind === "injected" ? "Connecting..." : "Browser wallet"}
        </button>
        <button
          onClick={() => void connect("walletconnect")}
          disabled={connectingKind !== null}
          className="min-h-[44px] shrink-0 rounded-xl bg-gold px-3 py-2 text-sm font-semibold text-ink hover:bg-gold/90 disabled:cursor-not-allowed disabled:opacity-60"
          title="Connect any mobile wallet by scanning the WalletConnect QR code"
        >
          {connectingKind === "walletconnect" ? "Opening..." : "Use my wallet"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      {!chainOk && (
        <button
          onClick={() => void switchChain()}
          className="min-h-[44px] rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg hover:border-muted/50"
          title="Switch your wallet to BNB Smart Chain testnet"
        >
          Wrong network. Switch
        </button>
      )}
      {walletKind === "walletconnect" && (
        <span className="hidden rounded-full border border-line px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-muted sm:inline">
          WC
        </span>
      )}
      <a
        href={`https://testnet.bscscan.com/address/${account}`}
        target="_blank"
        rel="noreferrer"
        className="min-h-[44px] rounded-xl border border-line bg-surface px-3 py-2 font-mono text-xs text-fg hover:border-muted/50 sm:min-h-0"
        title="View your address on BscScan"
      >
        {shortAddress(account)}
      </a>
      <button
        onClick={() => void disconnect()}
        className="min-h-[44px] rounded-xl px-3 py-2 text-xs font-medium text-muted hover:text-fg sm:min-h-0"
        title="Disconnect the wallet"
      >
        Disconnect
      </button>
    </div>
  );
}
