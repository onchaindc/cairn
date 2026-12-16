"use client";

// Minimal typed window.ethereum access (EIP-1193).
import { CHAIN_ID, CHAIN_NAME, RPC_URL } from "./config";

export interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] | object }): Promise<unknown>;
  on?(event: string, handler: (...args: unknown[]) => void): void;
  removeListener?(event: string, handler: (...args: unknown[]) => void): void;
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

export function getProvider(): Eip1193Provider | null {
  if (typeof window === "undefined") return null;
  return window.ethereum ?? null;
}

export class WalletError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WalletError";
  }
}

export async function connectAccounts(): Promise<string[]> {
  const provider = getProvider();
  if (!provider) {
    throw new WalletError("No injected wallet found. Please install MetaMask or Binance Wallet.");
  }
  const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
  if (!accounts?.length) throw new WalletError("No accounts were returned by the wallet.");
  return accounts;
}

const bscTestnetHex = `0x${CHAIN_ID.toString(16)}`;

export async function ensureChain(): Promise<void> {
  const provider = getProvider();
  if (!provider) throw new WalletError("No wallet available.");
  const chainIdHex = (await provider.request({ method: "eth_chainId" })) as string;
  if (parseInt(chainIdHex, 16) === CHAIN_ID) return;
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: bscTestnetHex }],
    });
  } catch {
    // 4902 = chain not added yet; try adding it.
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: bscTestnetHex,
          chainName: CHAIN_NAME,
          nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
          rpcUrls: [RPC_URL, "https://bsc-testnet-dataseed.bnbchain.org"],
          blockExplorerUrls: ["https://testnet.bnbchain.org"],
        },
      ],
    });
  }
}
