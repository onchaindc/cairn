import 'dotenv/config';
import { createPublicClient, formatEther, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

async function main() {
  const rpc = process.env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet-rpc.publicnode.com';
  const pc = createPublicClient({ transport: http(rpc) });
  const key = process.env.PRIVATE_KEY as `0x${string}` | undefined;
  if (!key) throw new Error('PRIVATE_KEY not set in .env');
  const address = privateKeyToAccount(key).address;
  const chainId = await pc.getChainId();
  const balance = await pc.getBalance({ address });
  console.log(`chain ${chainId} | ${address} | ${formatEther(balance)} tBNB`);
  if (balance === 0n) console.log('-> unfunded: claim tBNB from the official BSC testnet faucet.');
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
