// Shared chain + contract config for the Cairn web app.
// NOTE: everything here is PUBLIC data (testnet deployment); no secrets in this file.

export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? 97);
export const CHAIN_NAME = "BNB Smart Chain Testnet";
export const RPC_URL = process.env.NEXT_PUBLIC_BSC_RPC ?? "https://bsc-testnet-rpc.publicnode.com";
export const EXPLORER = "https://testnet.bnbchain.org";

// Deployed Cairn registry on BSC testnet (chain 97). Baked in as the default so
// the app is never left unconfigured; NEXT_PUBLIC_CAIRN_ADDRESS overrides it.
const DEFAULT_CAIRN_ADDRESS = "0x47b8cf43927dd5f6f85f1a0d1d929c9570953fda";
export const CAIRN_ADDRESS = (process.env.NEXT_PUBLIC_CAIRN_ADDRESS || DEFAULT_CAIRN_ADDRESS) as `0x${string}`;

export function isCairnConfigured(): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(CAIRN_ADDRESS);
}

export const ATTEMPT_FEE_WEI = 1_000_000_000_000_000n; // 0.001 BNB — mirrors the contract constant
export const ATTEMPT_FEE_BNB = "0.001";
export const MAX_ATTEMPTS = 5; // mirrors the contract constant

// Public demo deployment records (private keys are NOT here — they live in the
// gitignored contracts/.env on the operator machine and are never shipped).
export const DEPLOY_RECORDS = {
  cairn: CAIRN_ADDRESS,
  fheCounter: "0x72d7732863257598ba858adc0cf85ef1efab48a2",
  deployer: "0xE307A3A6580Fb81C1476db8ED878B3C31AbBaE9B",
  attester: "0xE307A3A6580Fb81C1476db8ED878B3C31AbBaE9B",
  auditor: "0xe3F4711BDbc65728d9fF67b5a0F237E1AdCd0C48",
  lenderA: "0x7D1fC11E8A3709D259e233e40BdB2D1F5A67446d",
  lenderB: "0x87d45Ba1a25156798ee3d7C2b148e36d92C81857",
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
