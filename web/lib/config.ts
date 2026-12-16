// Shared chain + contract config for the Cairn web app.
// NOTE: everything here is PUBLIC data (testnet deployment); no secrets in this file.

export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? 97);
export const CHAIN_NAME = "BNB Smart Chain Testnet";
export const RPC_URL = process.env.NEXT_PUBLIC_BSC_RPC ?? "https://bsc-testnet-rpc.publicnode.com";
export const EXPLORER = "https://testnet.bscscan.com";

// WalletConnect relay project ID (free account at cloud.walletconnect.com).
// Public client-side value — the project ID only authorizes relay usage, it is
// not a secret, but it must be the app owner's own ID (per-App quotas).
export const WC_PROJECT_ID = (process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "").trim();

export function isWcConfigured(): boolean {
  return WC_PROJECT_ID.length >= 16 && /^[0-9a-f]+$/i.test(WC_PROJECT_ID);
}

// Deployed Cairn registry on BSC testnet (chain 97). Baked in as the default so
// the app is never left unconfigured; NEXT_PUBLIC_CAIRN_ADDRESS overrides it.
const DEFAULT_CAIRN_ADDRESS = "0x7fdf15eb5d3f93d2792b0f71b42ce4bdd012a97f";
export const CAIRN_ADDRESS = (process.env.NEXT_PUBLIC_CAIRN_ADDRESS || DEFAULT_CAIRN_ADDRESS) as `0x${string}`;

export function isCairnConfigured(): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(CAIRN_ADDRESS);
}

export const ATTEMPT_FEE_WEI = 1_000_000_000_000_000n; // 0.001 BNB — mirrors the contract constant
export const ATTEMPT_FEE_BNB = "0.001";
export const MAX_ATTEMPTS = 5; // mirrors the contract constant

// Public demo deployment records (private keys are NOT here — they live in the
// gitignored contracts/.env on the operator machine and are never shipped).
// Set 3 (2026-12-17): sets 1 and 2 were lost to sandbox recycles; set 3 keys are
// held by the owner (handoff file) and drive the registry below.
export const DEPLOY_RECORDS = {
  cairn: CAIRN_ADDRESS,
  fheCounter: "0x72d7732863257598ba858adc0cf85ef1efab48a2", // round 1; not redeployed (D24)
  deployer: "0x2151fCBCA663B4129daCF4aceB380c708796d4f6",
  attester: "0x2151fCBCA663B4129daCF4aceB380c708796d4f6",
  auditor: "0x04345c1E68a96083F703c63B57Be82b3Fa3B6EAb",
  lenderA: "0xD3F97fbe6f5D28e8310Fd6Fe7B00B66Ed927DaA0",
  lenderB: "0x6121DEfD704FA4d1F1518653B7b545493Eaff97a",
} as const;

export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function explorerTx(hash: string): string {
  return `${EXPLORER}/tx/${hash}`;
}

export function explorerAddress(address: string): string {
  return `${EXPLORER}/address/${address}`;
}

export const LAST_ASSET_KEY = "cairn:lastAssetId";

export function rememberAsset(assetId: string): void {
  try {
    window.localStorage.setItem(LAST_ASSET_KEY, assetId);
  } catch {
    // storage unavailable (private mode) — the demo keeps working without the handoff
  }
}

export function recallAsset(): string {
  try {
    return window.localStorage.getItem(LAST_ASSET_KEY) ?? "";
  } catch {
    return "";
  }
}
