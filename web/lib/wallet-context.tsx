"use client";

// Single wallet state for the whole app (context provider). Every component
// reads the same account/chain state, and connect/switch failures surface as a
// visible banner instead of dying silently in the console.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Address } from "viem";
import { CHAIN_ID } from "./config";
import { connectAccounts, ensureChain, getProvider } from "./wallet";

interface WalletContextValue {
  account: Address | null;
  chainOk: boolean;
  connecting: boolean;
  error: string;
  connect: () => Promise<void>;
  disconnect: () => void;
  clearError: () => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<Address | null>(null);
  const [chainOk, setChainOk] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refreshChain = useCallback(async () => {
    const provider = getProvider();
    if (!provider) return;
    try {
      const chainIdHex = (await provider.request({ method: "eth_chainId" })) as string;
      if (mounted.current) setChainOk(parseInt(chainIdHex, 16) === CHAIN_ID);
    } catch {
      // leave chain state as-is; the header shows the switch button
    }
  }, []);

  // Initial state + silent reconnect: if the wallet is already authorized
  // (eth_accounts does not prompt), restore the session without user action.
  useEffect(() => {
    const provider = getProvider();
    if (!provider) return;
    void refreshChain();
    provider
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        const list = accounts as string[];
        if (mounted.current && list?.length) setAccount(list[0] as Address);
      })
      .catch(() => undefined);
    const onAccounts = (args: unknown) => {
      const list = args as string[];
      if (mounted.current) setAccount(list && list.length > 0 ? (list[0] as Address) : null);
    };
    const onChain = () => void refreshChain();
    provider.on?.("accountsChanged", onAccounts);
    provider.on?.("chainChanged", onChain);
    return () => {
      provider.removeListener?.("accountsChanged", onAccounts);
      provider.removeListener?.("chainChanged", onChain);
    };
  }, [refreshChain]);

  const connect = useCallback(async () => {
    setError("");
    setConnecting(true);
    try {
      const accounts = await connectAccounts();
      if (mounted.current) setAccount(accounts[0] as Address);
      try {
        await ensureChain();
      } catch {
        setError("Could not switch the wallet to BNB Smart Chain testnet (chain 97). Switch it manually in your wallet, then retry.");
      }
      await refreshChain();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (/user rejected|rejected the request|UserDenied/i.test(raw)) {
        setError("Connection was rejected in your wallet. Click Connect wallet to try again.");
      } else if (/No injected wallet/.test(raw)) {
        setError(raw);
      } else {
        setError("Could not reach your wallet. Make sure MetaMask or Binance Wallet is unlocked, then retry.");
      }
    } finally {
      if (mounted.current) setConnecting(false);
    }
  }, [refreshChain]);

  const disconnect = useCallback(() => {
    setAccount(null);
    setError("");
  }, []);

  const clearError = useCallback(() => setError(""), []);

  const value = useMemo(
    () => ({ account, chainOk, connecting, error, connect, disconnect, clearError }),
    [account, chainOk, connecting, error, connect, disconnect, clearError],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside <WalletProvider>.");
  return ctx;
}
