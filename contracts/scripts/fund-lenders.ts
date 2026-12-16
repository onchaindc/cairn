/**
 * Distributes tBNB from the funded deployer to the demo lenders.
 * Owner funds ONLY the deployer/attester; this script sends a small gas
 * stipend to lenderA and lenderB (each pledge costs 0.001 tBNB fee + gas).
 * The auditor needs no funds (decryption is an off-chain KMS call).
 *
 * Usage: npx tsx scripts/fund-lenders.ts [amountPerLenderInTBNB]
 * Default stipend: 0.01 tBNB per lender (enough for ~5 pledge attempts each).
 */
import 'dotenv/config';
import {createPublicClient, createWalletClient, formatEther, http, parseEther} from 'viem';
import {privateKeyToAccount} from 'viem/accounts';
import {bscTestnet} from 'viem/chains';

const RPC = process.env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet-rpc.publicnode.com';
const STIPEND = parseEther(process.argv[2] ?? '0.01');

async function main() {
  const deployerKey = process.env.PRIVATE_KEY as `0x${string}` | undefined;
  const targets: Array<{env: string; label: string}> = [
    {env: 'LENDER_A_KEY', label: 'lenderA'},
    {env: 'LENDER_B_KEY', label: 'lenderB'},
  ];
  if (!deployerKey) {
    console.error('PRIVATE_KEY missing in contracts/.env');
    process.exitCode = 1;
    return;
  }
  const deployer = privateKeyToAccount(deployerKey);
  const pc = createPublicClient({chain: bscTestnet, transport: http(RPC)});
  const wc = createWalletClient({account: deployer, chain: bscTestnet, transport: http(RPC)});

  const balance = await pc.getBalance({address: deployer.address});
  console.log(`deployer ${deployer.address} | ${formatEther(balance)} tBNB`);
  if (balance < STIPEND * 2n) {
    console.error('-> deployer balance too low to fund both lenders; fund the deployer first.');
    process.exitCode = 1;
    return;
  }

  for (const t of targets) {
    const key = process.env[t.env] as `0x${string}` | undefined;
    if (!key) {
      console.error(`${t.label}: no key in .env (${t.env})`);
      process.exitCode = 1;
      return;
    }
    const to = privateKeyToAccount(key).address;
    const hash = await wc.sendTransaction({to, value: STIPEND});
    const receipt = await pc.waitForTransactionReceipt({hash});
    console.log(
      `${t.label}: sent ${formatEther(STIPEND)} tBNB to ${to} | tx ${receipt.transactionHash} | status ${receipt.status}`,
    );
  }
  console.log('done. lenders funded.');
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
