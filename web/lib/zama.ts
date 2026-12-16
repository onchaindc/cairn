"use client";

// Lazily initialised Zama SDK + viem clients bound to the connected wallet.
import type { Address, WalletClient } from "viem";
import { createPublicClient, createWalletClient, custom, http } from "viem";
import { bscTestnet as bscTestnetViem } from "viem/chains";
import { RPC_URL } from "./config";
import { getActiveProvider, type Eip1193Provider } from "./wallet";

type ZamaSDK = import("@zama-fhe/sdk").ZamaSDK;

let publicClientSingleton: ReturnType<typeof createPublicClient> | null = null;

export function getPublicClient() {
  if (!publicClientSingleton) {
    publicClientSingleton = createPublicClient({
      chain: bscTestnetViem,
      transport: http(RPC_URL),
    });
  }
  return publicClientSingleton;
}

function walletClientFor(account: Address): WalletClient {
  const provider = getActiveProvider() as Eip1193Provider | null;
  if (!provider) throw new Error("No wallet provider available.");
  return createWalletClient({
    chain: bscTestnetViem,
    transport: custom(provider as never),
    account,
  });
}

/** A viem wallet client bound to the injected provider for a given account (for tx sending). */
export function getWalletClient(account: Address): WalletClient {
  return walletClientFor(account);
}

const sdkCache = new Map<string, ZamaSDK>();

export async function getZamaSdk(account: Address): Promise<ZamaSDK> {
  const cached = sdkCache.get(account.toLowerCase());
  if (cached) return cached;
  const [{ ZamaSDK: Sdk }, { web }, { createConfig }, chainsMod] = await Promise.all([
    import("@zama-fhe/sdk"),
    import("@zama-fhe/sdk/web"),
    import("@zama-fhe/sdk/viem"),
    import("@zama-fhe/sdk/chains"),
  ]);
  const chain = { ...chainsMod.bscTestnet, network: RPC_URL } as const;
  const sdk = new Sdk(
    createConfig({
      chains: [chain],
      // viem's client generics (account present/absent) don't line up with the SDK's
      // expected minimal types; the runtime objects are plain viem clients.
      publicClient: getPublicClient() as never,
      walletClient: walletClientFor(account) as never,
      relayers: { [chain.id]: web() },
    } as never) as never,
  );
  sdkCache.set(account.toLowerCase(), sdk);
  return sdk;
}

/** Encrypt one uint64 value for a contract call. */
export async function encryptUint64(
  sdk: ZamaSDK,
  contractAddress: string,
  userAddress: string,
  value: bigint,
): Promise<{ encrypted: `0x${string}`; proof: `0x${string}` }> {
  const { encryptedValues, inputProof } = await sdk.encrypt({
    values: [{ value, type: "euint64" }],
    contractAddress: contractAddress as Address,
    userAddress: userAddress as Address,
  });
  return { encrypted: encryptedValues[0] as `0x${string}`, proof: inputProof as `0x${string}` };
}

/**
 * User-decrypt a batch of handles (each must be ACL-allowed for the connected
 * account). Returns values in the same order as the input handles. Uninitialized
 * zero handles are a caller-side concern: never decrypt a handle that the
 * contract has never written to.
 */
export async function decryptHandles(
  sdk: ZamaSDK,
  handles: readonly (`0x${string}` | string)[],
  contractAddress: string,
): Promise<Array<string | bigint | boolean | undefined>> {
  const values = await sdk.decryption.decryptValues(
    handles.map((h) => ({ encryptedValue: h as `0x${string}`, contractAddress: contractAddress as Address })),
  );
  return handles.map((h) => values[h as `0x${string}`] as string | bigint | boolean | undefined);
}
