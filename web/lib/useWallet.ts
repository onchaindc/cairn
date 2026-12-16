"use client";

import { useCallback, useEffect, useState } from "react";
import { CHAIN_ID } from "./config";
import { connectAccounts, ensureChain, getProvider, WalletError } from "./wallet";
import type { Address } from "viem";

export interface WalletState {
  account: Address | null;
  chainOk: boolean;
  connecting: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
}

export function useWallet(): WalletState {
  const [account, setAccount] = useState<Address | null>(null);
  const [chainOk, setChainOk] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const refreshChain = useCallback(async () => {
    const provider = getProvider();
    if (!provider) return;
    const chainIdHex = (await provider.request({ method: "eth_chainId" })) as string;
    setChainOk(parseInt(chainIdHex, 16) === CHAIN_ID);
  }, []);

  useEffect(() => {
    refreshChain();
    const provider = getProvider();
    const onAccounts = (args: unknown) => {
      const accounts = args as string[];
      setAccount(accounts && accounts.length > 0 ? (accounts[0] as Address) : null);
    };
    const onChain = () => void refreshChain();
    provider?.on?.("accountsChanged", onAccounts);
    provider?.on?.("chainChanged", onChain);
    return () => {
      provider?.removeListener?.("accountsChanged", onAccounts);
      provider?.removeListener?.("chainChanged", onChain);
    };
  }, [refreshChain]);

  const connect = useCallback(async () => {
    setConnecting(true);
    try {
      const accounts = await connectAccounts();
      setAccount(accounts[0] as Address);
      await ensureChain();
      await refreshChain();
    } finally {
      setConnecting(false);
    }
  }, [refreshChain]);

  const disconnect = useCallback(() => {
    setAccount(null);
  }, []);

  return { account, chainOk, connecting, connect, disconnect };
}
