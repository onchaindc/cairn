/**
 * Task 3 — scripted Cairn demo scenario on BSC testnet.
 *
 * Story: asset capped at 100. Lender A pledges 60 -> accepted.
 * Lender B pledges 60 -> rejected. B never learns A's amount or identity.
 * The auditor decrypts the running total (60).
 *
 * Prereqs: .env with PRIVATE_KEY/AUDITOR_KEY/LENDER_A_KEY/LENDER_B_KEY (all funded),
 * AUDITOR_ADDRESS, and CAIRN_ADDRESS (deployed via `npm run deploy:cairn:bsc`).
 * Run: npm run demo:bsc
 */
import 'dotenv/config';

import {network} from 'hardhat';
import {bscTestnet, node} from '@zama-fhe/sdk/node';
import type {FheChain} from '@zama-fhe/sdk/node';
import {createConfig} from '@zama-fhe/sdk/viem';
import {ZamaSDK} from '@zama-fhe/sdk';
import {keccak256, toHex, getAddress, type WalletClient} from 'viem';

const cairnAbi = [
  {
    type: 'function',
    name: 'registerAsset',
    stateMutability: 'nonpayable',
    inputs: [
      {name: 'assetId', type: 'bytes32'},
      {name: 'encryptedCap', type: 'bytes32'},
      {name: 'inputProof', type: 'bytes'},
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'pledge',
    stateMutability: 'payable',
    inputs: [
      {name: 'assetId', type: 'bytes32'},
      {name: 'encryptedAmount', type: 'bytes32'},
      {name: 'inputProof', type: 'bytes'},
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'releasePledge',
    stateMutability: 'nonpayable',
    inputs: [{name: 'assetId', type: 'bytes32'}],
    outputs: [],
  },
  {
    type: 'function',
    name: 'getTotalPledged',
    stateMutability: 'view',
    inputs: [{name: 'assetId', type: 'bytes32'}],
    outputs: [{name: '', type: 'bytes32'}],
  },
  {
    type: 'function',
    name: 'getPledged',
    stateMutability: 'view',
    inputs: [
      {name: 'assetId', type: 'bytes32'},
      {name: 'lender', type: 'address'},
    ],
    outputs: [{name: '', type: 'bytes32'}],
  },
  {
    type: 'function',
    name: 'getLastDecision',
    stateMutability: 'view',
    inputs: [
      {name: 'assetId', type: 'bytes32'},
      {name: 'lender', type: 'address'},
    ],
    outputs: [{name: '', type: 'bytes32'}],
  },
  {
    type: 'function',
    name: 'getLastAccepted',
    stateMutability: 'view',
    inputs: [
      {name: 'assetId', type: 'bytes32'},
      {name: 'lender', type: 'address'},
    ],
    outputs: [{name: '', type: 'bytes32'}],
  },
  {type: 'function', name: 'ATTEMPT_FEE', stateMutability: 'view', inputs: [], outputs: [{name: '', type: 'uint256'}]},
] as const;

const results: Record<string, unknown> = {steps: []};

function log(step: string, extra?: Record<string, unknown>): void {
  console.log(`\n== ${step}`);
  if (extra) {
    console.log(JSON.stringify(extra, null, 2));
    (results.steps as unknown[]).push({step, ...extra});
  }
}

async function main(): Promise<void> {
  const cairnAddress = process.env.CAIRN_ADDRESS as `0x${string}` | undefined;
  if (!cairnAddress) {
    throw new Error('Missing CAIRN_ADDRESS in .env — deploy first with: npm run deploy:cairn:bsc');
  }

  const connection = await network.create();
  const {viem} = connection;
  const wallets = await viem.getWalletClients();
  if (wallets.length < 4) throw new Error('Need 4 wallets in .env: PRIVATE_KEY, AUDITOR_KEY, LENDER_A_KEY, LENDER_B_KEY');
  const [attester, , lenderA, lenderB] = wallets;
  const publicClient = await viem.getPublicClient();
  const rpcUrl = process.env.BSC_TESTNET_RPC_URL ?? 'https://bsc-testnet-rpc.publicnode.com';
  const chain = {...bscTestnet, network: rpcUrl} as const satisfies FheChain;

  const makeSdk = (walletClient: WalletClient) =>
    new ZamaSDK(
      createConfig({
        chains: [chain],
        publicClient,
        walletClient,
        relayers: {[chain.id]: node()},
      }),
    );

  const attesterSdk = makeSdk(attester);
  const aSdk = makeSdk(lenderA);
  const bSdk = makeSdk(lenderB);

  const fee = await publicClient.readContract({
    address: cairnAddress,
    abi: cairnAbi,
    functionName: 'ATTEMPT_FEE',
  });
  // Unique asset id per run so the demo is re-runnable.
  const assetId = keccak256(toHex(`cairn-demo-${Date.now()}`));
  log('setup', {cairn: cairnAddress, assetId, attemptFee: `${Number(fee) / 1e18} BNB`});

  // 1) Attester registers the asset with an encrypted cap of 100.
  const capEnc = await attesterSdk.encrypt({
    values: [{value: 100n, type: 'euint64'}],
    contractAddress: cairnAddress,
    userAddress: attester.account.address,
  });
  const txRegister = await attester.writeContract({
    address: cairnAddress,
    abi: cairnAbi,
    functionName: 'registerAsset',
    args: [assetId, capEnc.encryptedValues[0], capEnc.inputProof],
    account: attester.account,
  });
  const rRegister = await publicClient.waitForTransactionReceipt({hash: txRegister});
  log('1) attester registered asset (encrypted cap = 100)', {tx: txRegister, status: rRegister.status});

  // 2) Lender A pledges 60 -> must be ACCEPTED.
  const aEnc = await aSdk.encrypt({
    values: [{value: 60n, type: 'euint64'}],
    contractAddress: cairnAddress,
    userAddress: lenderA.account.address,
  });
  const txA = await lenderA.writeContract({
    address: cairnAddress,
    abi: cairnAbi,
    functionName: 'pledge',
    args: [assetId, aEnc.encryptedValues[0], aEnc.inputProof],
    account: lenderA.account,
    value: fee,
  });
  await publicClient.waitForTransactionReceipt({hash: txA});

  const aDecision = (await publicClient.readContract({
    address: cairnAddress,
    abi: cairnAbi,
    functionName: 'getLastDecision',
    args: [assetId, getAddress(lenderA.account.address)],
  })) as `0x${string}`;
  const aAccepted = (await publicClient.readContract({
    address: cairnAddress,
    abi: cairnAbi,
    functionName: 'getLastAccepted',
    args: [assetId, getAddress(lenderA.account.address)],
  })) as `0x${string}`;

  const aDecrypted = await aSdk.decryption.decryptValues([
    {encryptedValue: aDecision, contractAddress: cairnAddress},
    {encryptedValue: aAccepted, contractAddress: cairnAddress},
  ]);
  log('2) lender A pledged 60', {
    tx: txA,
    decision: aDecrypted[aDecision],
    acceptedAmount: String(aDecrypted[aAccepted]),
  });
  if (aDecrypted[aDecision] !== true || aDecrypted[aAccepted] !== 60n) {
    throw new Error('Lender A pledge should have been accepted with 60');
  }

  // 3) Lender B pledges 60 -> must be REJECTED (only 40 room left).
  const bEnc = await bSdk.encrypt({
    values: [{value: 60n, type: 'euint64'}],
    contractAddress: cairnAddress,
    userAddress: lenderB.account.address,
  });
  const txB = await lenderB.writeContract({
    address: cairnAddress,
    abi: cairnAbi,
    functionName: 'pledge',
    args: [assetId, bEnc.encryptedValues[0], bEnc.inputProof],
    account: lenderB.account,
    value: fee,
  });
  await publicClient.waitForTransactionReceipt({hash: txB});

  const bDecision = (await publicClient.readContract({
    address: cairnAddress,
    abi: cairnAbi,
    functionName: 'getLastDecision',
    args: [assetId, getAddress(lenderB.account.address)],
  })) as `0x${string}`;
  const bAccepted = (await publicClient.readContract({
    address: cairnAddress,
    abi: cairnAbi,
    functionName: 'getLastAccepted',
    args: [assetId, getAddress(lenderB.account.address)],
  })) as `0x${string}`;
  const bDecrypted = await bSdk.decryption.decryptValues([
    {encryptedValue: bDecision, contractAddress: cairnAddress},
    {encryptedValue: bAccepted, contractAddress: cairnAddress},
  ]);
  log('3) lender B pledged 60 (over remaining room)', {
    tx: txB,
    decision: bDecrypted[bDecision],
    acceptedAmount: String(bDecrypted[bAccepted]),
  });
  if (bDecrypted[bDecision] !== false || bDecrypted[bAccepted] !== 0n) {
    throw new Error('Lender B pledge should have been rejected with 0');
  }

  // 4) B tries to decrypt A's private handles -> must fail (ACL).
  const aPledgedHandle = (await publicClient.readContract({
    address: cairnAddress,
    abi: cairnAbi,
    functionName: 'getPledged',
    args: [assetId, getAddress(lenderA.account.address)],
  })) as `0x${string}`;
  let blocked = false;
  try {
    await bSdk.decryption.decryptValues([{encryptedValue: aPledgedHandle, contractAddress: cairnAddress}]);
  } catch {
    blocked = true;
  }
  log('4) lender B attempted to read lender A pledged amount', {blockedByAcl: blocked});
  if (!blocked) throw new Error('ACL failed: lender B could decrypt lender A data!');

  // 5) Auditor decrypts the running total.
  const auditorWallet = (await viem.getWalletClients())[1];
  const auditorSdk = makeSdk(auditorWallet);
  const totalHandle = (await publicClient.readContract({
    address: cairnAddress,
    abi: cairnAbi,
    functionName: 'getTotalPledged',
    args: [assetId],
  })) as `0x${string}`;
  const total = await auditorSdk.decryption.decryptValues([
    {encryptedValue: totalHandle, contractAddress: cairnAddress},
  ]);
  log('5) auditor decrypted running total', {total: String(total[totalHandle])});
  if (total[totalHandle] !== 60n) throw new Error(`Auditor total should be 60, got ${String(total[totalHandle])}`);

  log('DEMO OK — the demo story holds: A accepted (60), B rejected, B blind, auditor sees total', {});
  console.log('\nSummary written to contracts/demo-results.json');
  const fs = await import('node:fs');
  fs.writeFileSync('demo-results.json', JSON.stringify({...results, assetId}, null, 2));
}

main().catch((err) => {
  console.error('DEMO FAILED:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
