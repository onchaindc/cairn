import 'dotenv/config';
import {createPublicClient, formatEther, http} from 'viem';
import {privateKeyToAccount} from 'viem/accounts';

async function main() {
  const rpc = process.env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet-rpc.publicnode.com';
  const pc = createPublicClient({transport: http(rpc)});
  const chainId = await pc.getChainId();
  console.log(`chain ${chainId} via ${rpc}`);
  const roles: Array<{env: string; label: string}> = [
    {env: 'PRIVATE_KEY', label: 'deployer/attester'},
    {env: 'AUDITOR_KEY', label: 'auditor'},
    {env: 'LENDER_A_KEY', label: 'lenderA'},
    {env: 'LENDER_B_KEY', label: 'lenderB'},
  ];
  let missing = false;
  for (const role of roles) {
    const key = process.env[role.env] as `0x${string}` | undefined;
    if (!key) {
      console.log(`${role.label}: no key in .env (${role.env})`);
      missing = true;
      continue;
    }
    const address = privateKeyToAccount(key).address;
    const balance = await pc.getBalance({address});
    console.log(`${role.label}: ${address} | ${formatEther(balance)} tBNB`);
    if (balance === 0n) missing = true;
  }
  if (missing) console.log('-> some wallets are unfunded: claim tBNB from the official BSC testnet faucet.');
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
