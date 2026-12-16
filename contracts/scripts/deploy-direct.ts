/**
 * Direct deploy via viem (bypasses Ignition, which hung on the public RPC).
 * Usage: npx hardhat run scripts/deploy-direct.ts --network bscTestnet
 * Env: CONTRACT_NAME (FHECounter | Cairn), AUDITOR_ADDRESS (for Cairn).
 */
import 'dotenv/config';

import {network} from 'hardhat';

async function main(): Promise<void> {
  const name = process.env.CONTRACT_NAME ?? 'FHECounter';
  const connection = await network.create();
  const {viem} = connection;
  const [wallet] = await viem.getWalletClients();
  const pc = await viem.getPublicClient();

  console.log(`Deploying ${name} on chainId ${await pc.getChainId()} from ${wallet.account.address}`);

  const args = name === 'Cairn' ? [(process.env.AUDITOR_ADDRESS ?? wallet.account.address) as `0x${string}`] : [];
  const contract = await viem.deployContract(name, args as never, {client: {wallet}});

  console.log(`${name} deployed at ${contract.address}`);
}

main().catch((err) => {
  console.error('DEPLOY FAILED:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
