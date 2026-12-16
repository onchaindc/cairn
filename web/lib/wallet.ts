"use client";

// Wallet layer: one active EIP-1193 provider drives the whole app.
// Sources:
//   - "browser wallet"  -> window.ethereum (MetaMask / Binance Wallet injected)
//   - "walletconnect"   -> @walletconnect/ethereum-provider (QR / mobile wallets,
//                          sessions persisted by WC in localStorage)
// Whoever connects last becomes the ACTIVE provider; everything downstream
// (viem wallet client, chain switching, tx sending) talks to it via
// getActiveProvider(), so call sites never care which wallet kind is in use.
import { CHAIN_ID, CHAIN_NAME, RPC_URL, WC_PROJECT_ID } from "./config";

export type WalletKind = "injected" | "walletconnect";

/** Instance type of the WalletConnect EIP-1193 provider (type-only, no runtime import). */
type WcProvider = InstanceType<(typeof import("@walletconnect/ethereum-provider"))["EthereumProvider"]>;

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

// ---- active provider registry (module-level so non-React layers can read it) ----

let activeProvider: Eip1193Provider | null = null;
let activeKind: WalletKind | null = null;

export function setActiveProvider(provider: Eip1193Provider | null, kind: WalletKind | null): void {
  activeProvider = provider;
  activeKind = kind;
}

export function getActiveProvider(): Eip1193Provider | null {
  return activeProvider ?? getInjectedProvider();
}

export function getActiveKind(): WalletKind | null {
  return activeKind;
}

// ---- injected (window.ethereum) ----

export function getInjectedProvider(): Eip1193Provider | null {
  if (typeof window === "undefined") return null;
  return window.ethereum ?? null;
}

export class WalletError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WalletError";
  }
}

export async function connectInjected(): Promise<string[]> {
  const provider = getInjectedProvider();
  if (!provider) {
    throw new WalletError("No injected wallet found. Please install MetaMask or Binance Wallet.");
  }
  const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
  if (!accounts?.length) throw new WalletError("No accounts were returned by the wallet.");
  return accounts;
}

// ---- WalletConnect ----

let wcProviderPromise: Promise<WcProvider> | null = null;

type WcInitOptions = {
  projectId: string;
  chains: number[];
  rpcMap: Record<number, string>;
  showQrModal: boolean;
  metadata: { name: string; description: string; url: string; icons: string[] };
};

/**
 * Lazily build (once per page load) the WalletConnect EIP-1193 provider.
 * `EthereumProvider.init` restores the persisted session if there is one, but
 * never opens the QR modal by itself — that only happens on connect().
 */
async function getWcProvider(): Promise<WcProvider> {
  if (!wcProviderPromise) {
    const { EthereumProvider } = await import("@walletconnect/ethereum-provider");
    const options: WcInitOptions = {
      projectId: WC_PROJECT_ID,
      chains: [CHAIN_ID],
      rpcMap: { [CHAIN_ID]: RPC_URL },
      showQrModal: true, // WalletConnect's built-in QR/deep-link modal
      metadata: {
        name: "Cairn",
        description:
          "Confidential collateral registry on Zama Protocol — lenders pledge encrypted amounts against encrypted caps.",
        url: typeof window !== "undefined" ? window.location.origin : "https://cairn.app",
        icons: [],
      },
    };
    wcProviderPromise = EthereumProvider.init(options as never) as Promise<WcProvider>;
  }
  return wcProviderPromise;
}

/** True if a WalletConnect session is persisted in localStorage (cheap check, no relay). */
export function hasWcSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Object.keys(window.localStorage).some((k) => k.startsWith("wc@2:client"));
  } catch {
    return false;
  }
}

/**
 * Connect via WalletConnect: init the provider (or reuse it), then either adopt
 * the persisted session or open the QR modal. Resolves with the connected
 * accounts and the provider to make active.
 */
export async function connectWalletConnect(): Promise<{ provider: Eip1193Provider; accounts: string[] }> {
  const wc = await getWcProvider();
  let accounts: string[] = Array.isArray(wc.accounts) ? (wc.accounts as string[]) : [];
  if (!accounts.length) {
    await wc.connect();
    accounts = Array.isArray(wc.accounts) ? (wc.accounts as string[]) : [];
  }
  if (!accounts.length) throw new WalletError("WalletConnect returned no accounts.");
  return { provider: wc as unknown as Eip1193Provider, accounts };
}

/** Restore a persisted WalletConnect session (no modal, no pairing). */
export async function restoreWalletConnect(): Promise<{ provider: Eip1193Provider; accounts: string[] } | null> {
  if (!hasWcSession()) return null;
  const wc = await getWcProvider();
  const accounts = Array.isArray(wc.accounts) ? (wc.accounts as string[]) : [];
  if (!accounts.length) return null;
  return { provider: wc as unknown as Eip1193Provider, accounts };
}

export function disconnectWallet(provider: Eip1193Provider, kind: WalletKind): Promise<void> {
  if (kind === "walletconnect") {
    const wc = provider as unknown as WcProvider;
    return wc.disconnect().catch(() => undefined);
  }
  return Promise.resolve();
}

// ---- chain helpers (work on any EIP-1193 provider, injected or relayed) ----

const bscTestnetHex = `0x${CHAIN_ID.toString(16)}`;

export async function chainIdOf(provider: Eip1193Provider): Promise<number> {
  const chainIdHex = (await provider.request({ method: "eth_chainId" })) as string;
  return parseInt(chainIdHex, 16);
}

export async function ensureChainOn(provider: Eip1193Provider): Promise<void> {
  if ((await chainIdOf(provider)) === CHAIN_ID) return;
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: bscTestnetHex }],
    });
  } catch {
    // 4902 = chain not added yet; try adding it (relayed wallets add it silently).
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

export async function accountsOn(provider: Eip1193Provider): Promise<string[]> {
  const accounts = (await provider.request({ method: "eth_accounts" })) as string[];
  return accounts ?? [];
}
