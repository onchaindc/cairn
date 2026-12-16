"use client";

// Single wallet state for the whole app (context provider). Every component
// reads the same account/chain state, and connect/switch failures surface as a
// visible banner instead of dying silently in the console.
// Two wallet kinds are supported: injected browser wallets and WalletConnect
// (QR / mobile). The most recent successful connection becomes the active
// provider for the whole app.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Address } from "viem";
import { CHAIN_ID, isWcConfigured } from "./config";
import {
  accountsOn,
  chainIdOf,
  connectInjected,
  connectWalletConnect,
  disconnectWallet,
  ensureChainOn,
  getInjectedProvider,
  restoreWalletConnect,
  setActiveProvider,
  type Eip1193Provider,
  type WalletKind,
} from "./wallet";

interface WalletContextValue {
  account: Address | null;
  walletKind: WalletKind | null;
  chainOk: boolean;
  connectingKind: WalletKind | null;
  error: string;
  connect: (kind: WalletKind) => Promise<void>;
  disconnect: () => Promise<void>;
  switchChain: () => Promise<void>;
  clearError: () => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<Address | null>(null);
  const [walletKind, setWalletKind] = useState<WalletKind | null>(null);
  const [provider, setProvider] = useState<Eip1193Provider | null>(null);
  const [chainOk, setChainOk] = useState(false);
  const [connectingKind, setConnectingKind] = useState<WalletKind | null>(null);
  const [error, setError] = useState("");
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refreshChain = useCallback(async (p: Eip1193Provider | null) => {
    if (!p) return;
    try {
      setChainOk((await chainIdOf(p)) === CHAIN_ID);
    } catch {
      // leave chain state as-is; the header shows the switch button
    }
  }, []);

  // Initial state + silent reconnect:
  //  - injected: if the wallet is already authorized (eth_accounts does not
  //    prompt), restore the session without user action.
  //  - walletconnect: if a WC session is persisted in localStorage, re-init the
  //    provider once and adopt its accounts. No relay pairing is opened.
  useEffect(() => {
    let cancelled = false;
    const injected = getInjectedProvider();
    if (injected) {
      setProvider(injected);
      void refreshChain(injected);
      void accountsOn(injected)
        .then((list) => {
          if (!cancelled && list.length) {
            setActiveProvider(injected, "injected");
            setWalletKind("injected");
            setAccount(list[0] as Address);
          }
        })
        .catch(() => undefined);
    }
    void (async () => {
      try {
        const restored = await restoreWalletConnect();
        if (cancelled || !restored) return;
        setActiveProvider(restored.provider, "walletconnect");
        setProvider(restored.provider);
        setWalletKind("walletconnect");
        setAccount(restored.accounts[0] as Address);
        void refreshChain(restored.provider);
      } catch {
        // stale session / no relay reachability — user simply reconnects
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshChain]);

  // Event subscriptions for whichever provider is active.
  useEffect(() => {
    if (!provider) return;
    const onAccounts = (...args: unknown[]) => {
      const list = (args[0] as string[]) ?? [];
      if (mounted.current) setAccount(list.length > 0 ? (list[0] as Address) : null);
    };
    const onChain = () => void refreshChain(provider);
    provider.on?.("accountsChanged", onAccounts);
    provider.on?.("chainChanged", onChain);
    return () => {
      provider.removeListener?.("accountsChanged", onAccounts);
      provider.removeListener?.("chainChanged", onChain);
    };
  }, [provider, refreshChain]);

  const connect = useCallback(
    async (kind: WalletKind) => {
      setError("");
      if (kind === "walletconnect" && !isWcConfigured()) {
        setError(
          "WalletConnect needs a project ID: create one (free) at cloud.walletconnect.com, then set NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID and redeploy. The browser-wallet button works in the meantime.",
        );
        return;
      }
      setConnectingKind(kind);
      try {
        let next: Eip1193Provider;
        let accounts: string[];
        if (kind === "injected") {
          next = getInjectedProvider() as Eip1193Provider;
          accounts = await connectInjected();
        } else {
          const wc = await connectWalletConnect();
          next = wc.provider;
          accounts = wc.accounts;
        }
        if (!mounted.current) return;
        setActiveProvider(next, kind);
        setProvider(next);
        setWalletKind(kind);
        setAccount(accounts[0] as Address);
        try {
          await ensureChainOn(next);
        } catch {
          setError(
            "Could not switch the wallet to BNB Smart Chain testnet (chain 97). Switch it in your wallet, then retry.",
          );
        }
        await refreshChain(next);
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        if (/project ?id/i.test(raw)) {
          setError(raw);
        } else if (/user rejected|rejected the request|UserDenied|user disapproved|User rejected/i.test(raw)) {
          setError("Connection was rejected in your wallet. Click connect again to retry.");
        } else if (kind === "walletconnect" && /relay|websocket|network/i.test(raw)) {
          setError("WalletConnect relay could not be reached. Check the network connection, then retry.");
        } else if (/No injected wallet/.test(raw)) {
          setError(raw);
        } else {
          setError(
            kind === "walletconnect"
              ? "Could not finish the WalletConnect session. Scan the QR again with your mobile wallet."
              : "Could not reach your wallet. Make sure MetaMask or Binance Wallet is unlocked, then retry.",
          );
        }
      } finally {
        if (mounted.current) setConnectingKind(null);
      }
    },
    [refreshChain],
  );

  const disconnect = useCallback(async () => {
    const p = provider;
    const kind = walletKind;
    setAccount(null);
    setError("");
    if (p && kind) await disconnectWallet(p, kind);
    if (kind === "walletconnect") {
      // Drop the WC provider so a fresh QR session starts on next connect.
      setActiveProvider(null, null);
      setProvider(null);
    }
    setWalletKind(null);
  }, [provider, walletKind]);

  const switchChain = useCallback(async () => {
    if (!provider) return;
    setError("");
    try {
      await ensureChainOn(provider);
    } catch {
      setError("Could not switch the wallet to BNB Smart Chain testnet (chain 97). Switch it in your wallet, then retry.");
    }
    await refreshChain(provider);
  }, [provider, refreshChain]);

  const clearError = useCallback(() => setError(""), []);

  const value = useMemo(
    () => ({ account, walletKind, chainOk, connectingKind, error, connect, disconnect, switchChain, clearError }),
    [account, walletKind, chainOk, connectingKind, error, connect, disconnect, switchChain, clearError],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside <WalletProvider>.");
  return ctx;
}
