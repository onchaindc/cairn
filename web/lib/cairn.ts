"use client";

// Cairn contract ABI (minimal, only what the UI needs) + typed helpers.
import { getAddress, type Address, type WalletClient } from "viem";
import { CAIRN_ADDRESS } from "./config";
import { getPublicClient } from "./zama";

export const cairnAbi = [
  {
    type: "function",
    name: "registerAsset",
    stateMutability: "nonpayable",
    inputs: [
      { name: "assetId", type: "bytes32" },
      { name: "encryptedCap", type: "bytes32" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "pledge",
    stateMutability: "payable",
    inputs: [
      { name: "assetId", type: "bytes32" },
      { name: "encryptedAmount", type: "bytes32" },
      { name: "inputProof", type: "bytes" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "releasePledge",
    stateMutability: "nonpayable",
    inputs: [{ name: "assetId", type: "bytes32" }],
    outputs: [],
  },
  {
    type: "function",
    name: "isRegistered",
    stateMutability: "view",
    inputs: [{ name: "assetId", type: "bytes32" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "getCap",
    stateMutability: "view",
    inputs: [{ name: "assetId", type: "bytes32" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getTotalPledged",
    stateMutability: "view",
    inputs: [{ name: "assetId", type: "bytes32" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getPledged",
    stateMutability: "view",
    inputs: [
      { name: "assetId", type: "bytes32" },
      { name: "lender", type: "address" },
    ],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getLastDecision",
    stateMutability: "view",
    inputs: [
      { name: "assetId", type: "bytes32" },
      { name: "lender", type: "address" },
    ],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getLastAccepted",
    stateMutability: "view",
    inputs: [
      { name: "assetId", type: "bytes32" },
      { name: "lender", type: "address" },
    ],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getAttempts",
    stateMutability: "view",
    inputs: [
      { name: "assetId", type: "bytes32" },
      { name: "lender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint64" }],
  },
  {
    type: "function",
    name: "attemptsLeft",
    stateMutability: "view",
    inputs: [
      { name: "assetId", type: "bytes32" },
      { name: "lender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint64" }],
  },
  { type: "function", name: "MAX_ATTEMPTS", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint64" }] },
  { type: "function", name: "ATTEMPT_FEE", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "attester", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "address" }] },
  { type: "function", name: "auditor", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "address" }] },
] as const;

export function cairn(): Address {
  if (!CAIRN_ADDRESS) throw new Error("Cairn contract address is not configured (NEXT_PUBLIC_CAIRN_ADDRESS).");
  return getAddress(CAIRN_ADDRESS);
}

export async function readView<T>(functionName: string, args: readonly unknown[] = []): Promise<T> {
  const pc = getPublicClient();
  return pc.readContract({
    address: cairn(),
    abi: cairnAbi,
    functionName: functionName as never,
    args: args as never,
  }) as Promise<T>;
}

// viem's writeContract is generic over the literal function name; we pass names dynamically,
// so the args object is intentionally widened.
export async function sendTx(
  walletClient: WalletClient,
  account: Address,
  functionName: string,
  args: readonly unknown[],
  value?: bigint,
): Promise<`0x${string}`> {
  const hash = await walletClient.writeContract({
    address: cairn(),
    abi: cairnAbi,
    functionName,
    args,
    account,
    value,
  } as never);
  const pc = getPublicClient();
  await pc.waitForTransactionReceipt({ hash });
  return hash;
}

export function randomAssetId(): `0x${string}` {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return ("0x" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")) as `0x${string}`;
}

/** Friendly one-liner for known errors; generic message otherwise. */
export function friendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (/user rejected|rejected the request|UserDenied/i.test(raw)) return "The request was rejected in your wallet.";
  if (/insufficient funds/i.test(raw)) return "Not enough tBNB for gas or the attempt fee.";
  if (/AttemptLimitReached/i.test(raw)) return "Attempt limit reached for this asset. No more pledges allowed.";
  if (/NotAttester/i.test(raw)) return "Only the registered attester can register assets.";
  if (/AssetAlreadyRegistered/i.test(raw)) return "This asset id is already registered.";
  if (/AssetNotRegistered/i.test(raw)) return "This asset id is not registered yet.";
  if (/InsufficientFee/i.test(raw)) return "The pledge must include the attempt fee (0.001 BNB).";
  if (/NotEntitled|not authorized/i.test(raw)) return "This account is not allowed to decrypt this value.";
  return "Something went wrong. Please try again.";
}
