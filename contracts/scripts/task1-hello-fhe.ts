/**
 * Task 1 — BSC testnet hello world for Cairn.
 *
 * 1. Encrypts the value 42 (euint32) client-side with @zama-fhe/sdk.
 * 2. Writes it on-chain via FHECounter.increment (ZamaMultiChainConfig chainId 97).
 * 3. Reads back the encrypted handle and decrypts it for the owner via the Zama relayer.
 *
 * Prereqs: .env with PRIVATE_KEY (funded deployer) and FHECOUNTER_ADDRESS
 * (set by `npm run deploy:bsc`).
 */
import 'dotenv/config';

import { network } from 'hardhat';
import { bscTestnet, node } from '@zama-fhe/sdk/node';
import type { FheChain } from '@zama-fhe/sdk/node';
import { createConfig } from '@zama-fhe/sdk/viem';
import { ZamaSDK } from '@zama-fhe/sdk';

const counterAbi = [
  {
    type: 'function',
    name: 'increment',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'inputEuint32', type: 'bytes32' },
      { name: 'inputProof', type: 'bytes' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'getCount',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'bytes32' }],
  },
] as const;

const VALUE = 42n;

async function main(): Promise<void> {
  const counterAddress = process.env.FHECOUNTER_ADDRESS as `0x${string}` | undefined;
  if (!counterAddress) {
    throw new Error('Missing FHECOUNTER_ADDRESS in .env — deploy first with: npm run deploy:bsc');
  }

  const connection = await network.create();
  const { viem } = connection;
  const [wallet] = await viem.getWalletClients();
  const publicClient = await viem.getPublicClient();

  console.log('chainId:', await publicClient.getChainId());
  console.log('owner/decryptor:', wallet.account.address);
  console.log('FHECounter:', counterAddress);

  const rpcUrl = process.env.BSC_TESTNET_RPC_URL ?? 'https://bsc-testnet-rpc.publicnode.com';
  const chain = { ...bscTestnet, network: rpcUrl } as const satisfies FheChain;
  const sdk = new ZamaSDK(
    createConfig({
      chains: [chain],
      publicClient,
      walletClient: wallet,
      relayers: { [chain.id]: node() },
    }),
  );

  const before = (await publicClient.readContract({
    address: counterAddress,
    abi: counterAbi,
    functionName: 'getCount',
  })) as `0x${string}`;
  console.log('count handle before:', before);

  console.log(`encrypting ${VALUE} (euint32) client-side...`);
  const { encryptedValues, inputProof } = await sdk.encrypt({
    values: [{ value: VALUE, type: 'euint32' }],
    contractAddress: counterAddress,
    userAddress: wallet.account.address,
  });

  console.log('sending increment tx...');
  const hash = await wallet.writeContract({
    address: counterAddress,
    abi: counterAbi,
    functionName: 'increment',
    args: [encryptedValues[0], inputProof],
    account: wallet.account,
  });
  console.log('increment tx:', hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log('status:', receipt.status, 'block:', receipt.blockNumber);

  const after = (await publicClient.readContract({
    address: counterAddress,
    abi: counterAbi,
    functionName: 'getCount',
  })) as `0x${string}`;
  console.log('count handle after:', after);

  console.log('decrypting for owner via Zama relayer...');
  const values = await sdk.decryption.decryptValues([
    { encryptedValue: after, contractAddress: counterAddress },
    { encryptedValue: before, contractAddress: counterAddress },
  ]);
  // euint32 decrypts to a JS number, euint64 to bigint — normalize.
  const afterClear = BigInt(values[after] as string | number | bigint);
  const beforeClear = BigInt(values[before] as string | number | bigint);
  console.log('decrypted count before/after for owner:', beforeClear, '->', afterClear);

  if (afterClear !== beforeClear + VALUE) {
    throw new Error(`decrypt mismatch: expected ${beforeClear + VALUE}, got ${afterClear}`);
  }
  console.log('TASK 1 OK: encrypted write + owner decrypt succeeded on BSC testnet');
}

main().catch((err) => {
  console.error('TASK 1 FAILED:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
