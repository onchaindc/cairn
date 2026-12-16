/**
 * Generates a dedicated deployer wallet for Cairn (BSC testnet) and stores it in .env.
 * NEVER prints the private key; only the address.
 */
import fs from 'node:fs';
import path from 'node:path';

import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const envPath = path.join(process.cwd(), '.env');
let privateKey: `0x${string}` | undefined;

if (fs.existsSync(envPath)) {
  const match = fs.readFileSync(envPath, 'utf8').match(/^PRIVATE_KEY=(0x[0-9a-fA-F]{64})$/m);
  if (match) privateKey = match[1] as `0x${string}`;
}
if (!privateKey) {
  privateKey = generatePrivateKey();
  fs.appendFileSync(
    envPath,
    `\n# Cairn deployer (BSC testnet) - generated locally, NEVER commit\nPRIVATE_KEY=${privateKey}\n`,
  );
  console.log('New wallet generated and appended to .env');
} else {
  console.log('Existing wallet found in .env; keeping it.');
}
const account = privateKeyToAccount(privateKey);
console.log('Deployer address:', account.address);
