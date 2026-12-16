// Builds the owner key handoff file + web/.env.local from contracts/.env.
// NEVER prints private keys to stdout.
import fs from 'node:fs';
import path from 'node:path';

const root = '/home/z/my-project';
const env = fs.readFileSync(path.join(root, 'contracts/.env'), 'utf8');

function get(name) {
  const m = env.match(new RegExp(`^${name}=(0x[0-9a-fA-F]{64})$`, 'm'));
  if (!m) throw new Error(`missing ${name} in contracts/.env`);
  return m[1];
}

const keys = {
  attester: get('PRIVATE_KEY'),
  auditor: get('AUDITOR_KEY'),
  lenderA: get('LENDER_A_KEY'),
  lenderB: get('LENDER_B_KEY'),
};

const addresses = {
  attester: '0x2151fCBCA663B4129daCF4aceB380c708796d4f6',
  auditor: '0x04345c1E68a96083F703c63B57Be82b3Fa3B6EAb',
  lenderA: '0xD3F97fbe6f5D28e8310Fd6Fe7B00B66Ed927DaA0',
  lenderB: '0x6121DEfD704FA4d1F1518653B7b545493Eaff97a',
};

const handoff = `CAIRN DEMO WALLET SET 3 - BNB SMART CHAIN TESTNET ONLY
=======================================================
These are TESTNET keys for the hackathon demo. They hold worthless
testnet BNB. Still: store this file somewhere safe (password manager).

This is the third wallet set. Sets 1 and 2 were lost to sandbox resets
because nobody saved a copy outside the sandbox. Do not let this file
disappear.

WHICH WALLET NEEDS FUNDS? ONLY ONE.
  Fund the DEPLOYER/ATTESTER below with ~0.05 tBNB from the BSC testnet
  faucet. That is the ONLY wallet you touch. A script then splits a
  small stipend to the two lenders automatically. The auditor never
  needs funds.

ADDRESSES
  deployer/attester (FUND THIS ONE): ${addresses.attester}
  auditor (no funds, ever):          ${addresses.auditor}
  lenderA (funded by script):        ${addresses.lenderA}
  lenderB (funded by script):        ${addresses.lenderB}

VERCEL ENVIRONMENT VARIABLES (project settings, all environments).
Mark the four DEMO_* vars as Sensitive.
  DEMO_ATTESTER_KEY=${keys.attester}
  DEMO_LENDER_A_KEY=${keys.lenderA}
  DEMO_LENDER_B_KEY=${keys.lenderB}
  DEMO_AUDITOR_KEY=${keys.auditor}

PUBLIC VARS WHILE YOU ARE IN THERE:
  NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=<free project ID from cloud.walletconnect.com>
  NEXT_PUBLIC_CAIRN_ADDRESS=<new registry address, recorded in PLAN.md after deploy>
  NEXT_PUBLIC_BSC_RPC=https://bsc-testnet-rpc.publicnode.com
  NEXT_PUBLIC_CHAIN_ID=97

After the registry is deployed, the new contract address replaces the
old one everywhere (PLAN.md, web/lib/config.ts, DEMO_CAIRN_ADDRESS).
`;

fs.mkdirSync(path.join(root, 'download'), {recursive: true});
fs.writeFileSync(path.join(root, 'download/cairn-demo-keys-set3.txt'), handoff);

fs.writeFileSync(
  path.join(root, 'web/.env.local'),
  `# LOCAL DEV ONLY - same values the owner sets in Vercel
# (see download/cairn-demo-keys-set3.txt in the sandbox)
DEMO_ATTESTER_KEY=${keys.attester}
DEMO_LENDER_A_KEY=${keys.lenderA}
DEMO_LENDER_B_KEY=${keys.lenderB}
DEMO_AUDITOR_KEY=${keys.auditor}
`,
);

console.log('handoff file written: download/cairn-demo-keys-set3.txt');
console.log('web/.env.local written for local dev');
console.log('keys were NOT printed to stdout');
