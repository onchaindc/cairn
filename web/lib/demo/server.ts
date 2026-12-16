import "server-only";

// Server-side demo engine. Holds the demo wallet keys (server env vars only,
// never sent to the browser), talks to the deployed Cairn registry on BSC
// testnet, and keeps per-session demo state in memory.
//
// SDK pattern verified in Task 1 / Task 3 scripts (contracts/scripts/):
//   @zama-fhe/sdk/node -> bscTestnet chain preset + node() relayer
//   @zama-fhe/sdk/viem -> createConfig
//   ZamaSDK.encrypt / sdk.decryption.decryptValues
import {
  createPublicClient,
  createWalletClient,
  http,
  getAddress,
  keccak256,
  toHex,
  type Account,
  type Address,
  type WalletClient,
} from "viem";
import { bscTestnet as bscTestnetViem } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet, node } from "@zama-fhe/sdk/node";
import type { FheChain } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { ZamaSDK } from "@zama-fhe/sdk";
import { CAIRN_ADDRESS } from "@/lib/config";

// ---- configuration ----

const RPC_URL = process.env.DEMO_BSC_RPC ?? process.env.NEXT_PUBLIC_BSC_RPC ?? "https://bsc-testnet-rpc.publicnode.com";
const CAIRN = (process.env.DEMO_CAIRN_ADDRESS || CAIRN_ADDRESS) as `0x${string}`;

const DEMO_CAP = 100n; // demo story: asset capped at 100 (encrypted on-chain)
const MAX_AMOUNT = 1_000_000n; // sanity bound on pledge input
const MAX_ATTEMPTS_DISPLAY = 5; // mirrors the contract constant

type LenderKey = "a" | "b";

interface DemoKeys {
  attester?: `0x${string}`;
  lenderA?: `0x${string}`;
  lenderB?: `0x${string}`;
  auditor?: `0x${string}`;
}

function normalizeKey(raw: string | undefined): `0x${string}` | undefined {
  if (!raw) return undefined;
  const v = raw.trim().startsWith("0x") ? raw.trim() : `0x${raw.trim()}`;
  return /^0x[0-9a-fA-F]{64}$/.test(v) ? (v as `0x${string}`) : undefined;
}

function loadKeys(): DemoKeys {
  return {
    attester: normalizeKey(process.env.DEMO_ATTESTER_KEY),
    lenderA: normalizeKey(process.env.DEMO_LENDER_A_KEY),
    lenderB: normalizeKey(process.env.DEMO_LENDER_B_KEY),
    auditor: normalizeKey(process.env.DEMO_AUDITOR_KEY),
  };
}

export function missingKeys(): string[] {
  const k = loadKeys();
  const missing: string[] = [];
  if (!k.attester) missing.push("DEMO_ATTESTER_KEY");
  if (!k.lenderA) missing.push("DEMO_LENDER_A_KEY");
  if (!k.lenderB) missing.push("DEMO_LENDER_B_KEY");
  if (!k.auditor) missing.push("DEMO_AUDITOR_KEY");
  return missing;
}

// ---- friendly error codes (raw RPC errors never leave this module) ----

export type DemoErrorCode = "no_keys" | "out_of_funds" | "rate_limited" | "no_session" | "bad_request" | "chain_error";

export function friendlyDemoError(code: DemoErrorCode): string {
  switch (code) {
    case "no_keys":
      return "The live demo wallets are not configured on this server yet. Watch the recorded run below, or try again later.";
    case "out_of_funds":
      return "The demo wallets are out of testnet BNB right now. Watch the recorded run below instead.";
    case "rate_limited":
      return "Too many demo requests from your network. Wait a few minutes, then try again.";
    case "no_session":
      return "This demo session expired. Start a new demo to get a fresh asset.";
    case "bad_request":
      return "That request was not valid. Start a new demo and try again.";
    case "chain_error":
      return "The live demo hit a testnet problem. Start a new demo, or watch the recorded run below.";
  }
}

// ---- clients + SDK factory (lazy, per wallet) ----

let publicClient: ReturnType<typeof createPublicClient> | null = null;

function getPublicClient() {
  if (!publicClient) {
    publicClient = createPublicClient({ chain: bscTestnetViem, transport: http(RPC_URL) });
  }
  return publicClient;
}

function walletFromKey(key: `0x${string}`): { client: WalletClient; account: Account } {
  const account = privateKeyToAccount(key);
  return {
    client: createWalletClient({
      chain: bscTestnetViem,
      transport: http(RPC_URL),
      account,
    }),
    account,
  };
}

function sdkFor(walletClient: WalletClient): ZamaSDK {
  const chain = { ...bscTestnet, network: RPC_URL } as const satisfies FheChain;
  return new ZamaSDK(
    createConfig({
      chains: [chain],
      publicClient: getPublicClient() as never,
      walletClient: walletClient as never,
      relayers: { [chain.id]: node() },
    } as never) as never,
  );
}

// ---- minimal ABI for the demo (mirrors contracts/Cairn.sol) ----

const cairnAbi = [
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
    name: "isRegistered",
    stateMutability: "view",
    inputs: [{ name: "assetId", type: "bytes32" }],
    outputs: [{ name: "", type: "bool" }],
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
    name: "attemptsLeft",
    stateMutability: "view",
    inputs: [
      { name: "assetId", type: "bytes32" },
      { name: "lender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint64" }],
  },
  {
    type: "function",
    name: "ATTEMPT_FEE",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

// ---- rate limiting (per IP, sliding window, in memory) ----

const rateGlobal = globalThis as unknown as { __cairnDemoRates?: Map<string, number[]> };
const rateStore = (rateGlobal.__cairnDemoRates ??= new Map<string, number[]>());

export function rateLimit(ip: string, action: string, limit: number, windowMs: number): boolean {
  const key = `${ip}:${action}`;
  const now = Date.now();
  const hits = (rateStore.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    rateStore.set(key, hits);
    return false;
  }
  hits.push(now);
  rateStore.set(key, hits);
  return true;
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

// ---- session store (in memory, TTL, bounded) ----

export interface DemoStone {
  lender: LenderKey;
}

export interface DemoSession {
  id: string;
  assetId: `0x${string}`;
  createdAt: number;
  lastTouch: number;
  registerTx: `0x${string}`;
  /** Accepted pledges in order; the UI draws one stone per accepted pledge. */
  stones: DemoStone[];
  /** Lock against concurrent pledge sends on one session. */
  busyUntil: number;
}

const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_SESSIONS = 64;

const storeGlobal = globalThis as unknown as { __cairnDemoSessions?: Map<string, DemoSession> };
const sessions = (storeGlobal.__cairnDemoSessions ??= new Map<string, DemoSession>());

function pruneSessions(): void {
  const now = Date.now();
  for (const [id, s] of sessions) {
    if (now - s.lastTouch > SESSION_TTL_MS) sessions.delete(id);
  }
  while (sessions.size > MAX_SESSIONS) {
    const oldest = [...sessions.values()].sort((a, b) => a.lastTouch - b.lastTouch)[0];
    sessions.delete(oldest.id);
  }
}

export function getSession(id: string): DemoSession | null {
  pruneSessions();
  const s = sessions.get(id);
  if (!s) return null;
  s.lastTouch = Date.now();
  return s;
}

export function saveSession(s: DemoSession): void {
  s.lastTouch = Date.now();
  sessions.set(s.id, s);
}

// ---- actions (each maps chain failures to friendly codes) ----

function classifyChainError(err: unknown): DemoErrorCode {
  const raw = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (/insufficient (funds|balance)|exceeds balance|not enough/.test(raw)) return "out_of_funds";
  return "chain_error";
}

export class DemoError extends Error {
  code: DemoErrorCode;
  constructor(code: DemoErrorCode) {
    super(code);
    this.code = code;
  }
}

export interface CreateSessionResult {
  ok: true;
  sessionId: string;
  assetId: `0x${string}`;
  registerTx: `0x${string}`;
  cap: string;
}

export async function createSession(): Promise<CreateSessionResult> {
  const keys = loadKeys();
  if (!keys.attester) throw new DemoError("no_keys");
  const { client, account } = walletFromKey(keys.attester);
  const sdk = sdkFor(client);
  const pc = getPublicClient();

  const assetId = keccak256(toHex(`cairn-demo-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`));
  try {
    const capEnc = await sdk.encrypt({
      values: [{ value: DEMO_CAP, type: "euint64" }],
      contractAddress: CAIRN,
      userAddress: account.address,
    });
    const hash = await client.writeContract({
      address: CAIRN,
      abi: cairnAbi,
      functionName: "registerAsset",
      args: [assetId, capEnc.encryptedValues[0], capEnc.inputProof],
      account: account.address as Address,
      chain: bscTestnetViem,
    } as never);
    await pc.waitForTransactionReceipt({ hash });

    const session: DemoSession = {
      id: crypto.randomUUID(),
      assetId,
      createdAt: Date.now(),
      lastTouch: Date.now(),
      registerTx: hash,
      stones: [],
      busyUntil: 0,
    };
    saveSession(session);
    return { ok: true, sessionId: session.id, assetId, registerTx: hash, cap: DEMO_CAP.toString() };
  } catch (err) {
    throw new DemoError(classifyChainError(err));
  }
}

export interface PledgeResult {
  ok: true;
  accepted: boolean;
  tx: `0x${string}`;
  stones: number;
  attemptsLeft: string;
}

export async function pledge(session: DemoSession, lender: LenderKey, amountRaw: string): Promise<PledgeResult> {
  const keys = loadKeys();
  const key = lender === "a" ? keys.lenderA : keys.lenderB;
  if (!key) throw new DemoError("no_keys");
  if (!/^[0-9]{1,7}$/.test(amountRaw)) throw new DemoError("bad_request");
  const amount = BigInt(amountRaw);
  if (amount <= 0n || amount > MAX_AMOUNT) throw new DemoError("bad_request");

  const now = Date.now();
  if (session.busyUntil > now) throw new DemoError("rate_limited");
  session.busyUntil = now + 90_000;

  try {
    const { client, account: lenderAccount } = walletFromKey(key);
    const account = getAddress(lenderAccount.address);
    const sdk = sdkFor(client);
    const pc = getPublicClient();

    const fee = (await pc.readContract({ address: CAIRN, abi: cairnAbi, functionName: "ATTEMPT_FEE" })) as bigint;

    const enc = await sdk.encrypt({
      values: [{ value: amount, type: "euint64" }],
      contractAddress: CAIRN,
      userAddress: account,
    });
    const hash = await client.writeContract({
      address: CAIRN,
      abi: cairnAbi,
      functionName: "pledge",
      args: [session.assetId, enc.encryptedValues[0], enc.inputProof],
      account: lenderAccount.address as Address,
      chain: bscTestnetViem,
      value: fee,
    } as never);
    const receipt = await pc.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error("pledge reverted");

    const id = session.assetId;
    const [decisionHandle, acceptedHandle] = (await Promise.all([
      pc.readContract({ address: CAIRN, abi: cairnAbi, functionName: "getLastDecision", args: [id, account] }),
      pc.readContract({ address: CAIRN, abi: cairnAbi, functionName: "getLastAccepted", args: [id, account] }),
    ])) as [`0x${string}`, `0x${string}`];

    const values = await sdk.decryption.decryptValues([
      { encryptedValue: decisionHandle, contractAddress: CAIRN },
      { encryptedValue: acceptedHandle, contractAddress: CAIRN },
    ]);
    const decided = values[decisionHandle] === true;
    const acceptedAmount = typeof values[acceptedHandle] === "bigint" ? (values[acceptedHandle] as bigint) : 0n;
    const accepted = decided && acceptedAmount > 0n;

    if (accepted) session.stones.push({ lender });
    saveSession(session);

    let attemptsLeft = "unknown";
    try {
      const left = (await pc.readContract({
        address: CAIRN,
        abi: cairnAbi,
        functionName: "attemptsLeft",
        args: [id, account],
      })) as bigint;
      attemptsLeft = left.toString();
    } catch {
      // display-only field
    }

    return { ok: true, accepted, tx: hash, stones: session.stones.length, attemptsLeft };
  } catch (err) {
    throw new DemoError(classifyChainError(err));
  } finally {
    session.busyUntil = 0;
  }
}

export interface TotalResult {
  ok: true;
  total: string;
  stones: number;
}

export async function decryptTotal(session: DemoSession): Promise<TotalResult> {
  const keys = loadKeys();
  if (!keys.auditor) throw new DemoError("no_keys");
  try {
    const { client } = walletFromKey(keys.auditor);
    const sdk = sdkFor(client);
    const pc = getPublicClient();
    const totalHandle = (await pc.readContract({
      address: CAIRN,
      abi: cairnAbi,
      functionName: "getTotalPledged",
      args: [session.assetId],
    })) as `0x${string}`;
    const values = await sdk.decryption.decryptValues([{ encryptedValue: totalHandle, contractAddress: CAIRN }]);
    const total = values[totalHandle];
    const totalStr = (typeof total === "bigint" ? total : BigInt(total ?? 0)).toString();
    return { ok: true, total: totalStr, stones: session.stones.length };
  } catch (err) {
    throw new DemoError(classifyChainError(err));
  }
}

export const DEMO_INFO = {
  cap: DEMO_CAP.toString(),
  maxAttempts: MAX_ATTEMPTS_DISPLAY,
  feeBnb: "0.001",
  cairnAddress: CAIRN,
} as const;
