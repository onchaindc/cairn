/**
 * Generates the dedicated demo wallets for Cairn (BSC testnet) and stores them in .env.
 * Roles: deployer/attester, auditor, lenderA, lenderB.
 * NEVER prints private keys; only addresses.
 */
import fs from 'node:fs';
import path from 'node:path';

import {generatePrivateKey, privateKeyToAccount} from 'viem/accounts';

const envPath = path.join(process.cwd(), '.env');
const roles: Array<{env: string; label: string}> = [
  {env: 'PRIVATE_KEY', label: 'deployer/attester'},
  {env: 'AUDITOR_KEY', label: 'auditor'},
  {env: 'LENDER_A_KEY', label: 'lenderA'},
  {env: 'LENDER_B_KEY', label: 'lenderB'},
];

function readEnvVar(name: string): string | undefined {
  if (!fs.existsSync(envPath)) return undefined;
  const m = fs.readFileSync(envPath, 'utf8').match(new RegExp(`^${name}=(0x[0-9a-fA-F]{64})$`, 'm'));
  return m?.[1];
}

function appendEnvVar(name: string, value: string, comment: string): void {
  fs.appendFileSync(envPath, `\n# ${comment}\n${name}=${value}\n`);
}

for (const role of roles) {
  let key = readEnvVar(role.env);
  if (!key) {
    key = generatePrivateKey();
    appendEnvVar(role.env, key, `Cairn ${role.label} wallet (BSC testnet) - generated locally, NEVER commit`);
    console.log(`generated ${role.label} wallet`);
  } else {
    console.log(`existing  ${role.label} wallet kept`);
  }
  console.log(`  ${role.label}: ${privateKeyToAccount(key as `0x${string}`).address}`);
}

// Point the Cairn constructor at the auditor address in .env (replace or append).
const auditorKey = readEnvVar('AUDITOR_KEY');
if (auditorKey) {
  const auditorAddress = privateKeyToAccount(auditorKey as `0x${string}`).address;
  const env = fs.readFileSync(envPath, 'utf8');
  const line = `AUDITOR_ADDRESS=${auditorAddress}`;
  if (/^AUDITOR_ADDRESS=.*$/m.test(env)) {
    fs.writeFileSync(envPath, env.replace(/^AUDITOR_ADDRESS=.*$/m, line));
  } else {
    fs.appendFileSync(envPath, `\n# Cairn auditor address (constructor param)\n${line}\n`);
  }
  console.log(`AUDITOR_ADDRESS set to ${auditorAddress}`);
}
