// Shared chain + contract config for the Cairn web app.

export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? 97);
export const CHAIN_NAME = "BNB Smart Chain Testnet";
export const RPC_URL = process.env.NEXT_PUBLIC_BSC_RPC ?? "https://bsc-testnet-rpc.publicnode.com";
export const EXPLORER = "https://testnet.bnbchain.org";

export const CAIRN_ADDRESS = (process.env.NEXT_PUBLIC_CAIRN_ADDRESS ?? "") as `0x${string}`;

export function isCairnConfigured(): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(CAIRN_ADDRESS);
}

export const ATTEMPT_FEE_WEI = 1_000_000_000_000_000n; // 0.001 BNB — mirrors the contract constant

export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function explorerTx(hash: string): string {
  return `${EXPLORER}/tx/${hash}`;
}
