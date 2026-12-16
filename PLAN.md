# CAIRN — PLAN.md (source of truth)

Confidential collateral registry that stops double-pledging. An asset's value cap, each lender's
pledge and the running total are all encrypted (Zama Protocol FHEVM, BNB Smart Chain testnet).
The contract accepts a pledge only if `total + new pledge <= cap`; only the pledging lender learns
accept or reject. The asset attester and an auditor can decrypt the total. Lenders never see each
other's amounts or identities.

Demo story: asset capped at 100. Lender A pledges 60 -> accepted. Lender B pledges 60 -> rejected.
B never learns A's amount or identity.

Built for Zama Developer Program Season 6 / BNB Privacy Hackathon (HackQuest). Deadline 2027-01-15.

## Working rules (set by owner, never violated)

- Repo: github.com/onchaindc/cairn, work on `main`, commit small and often, push after every task.
- Commit author is ALWAYS `onchaindc <onchaindc@users.noreply.github.com>` — nobody else, ever.
- Never commit secrets. Secrets live in `.env` (gitignored); `.env.example` stays updated.
- Never create docs/pdfs unless the roadmap explicitly asks (Tasks 6/7 do).
- PLAN.md is the source of truth; tick tasks off after completion and record what was done, what
  broke, exact package versions, deployed addresses and tx hashes.
- No questions unless truly blocked; reasonable decisions get recorded in this file.
- No raw RPC/stack-trace errors shown to app users (frontend rule).

## Roadmap

- [ ] Task 1: Scaffold + BSC testnet hello world. Deploy the template's example confidential
      contract (FHECounter) to BSC testnet, write one encrypted value, decrypt it for the owner
      from a script. Record versions and config.
- [ ] Task 2: Cairn contract + tests using the local FHEVM mock. Cover: A accepted, B rejected,
      exact-cap boundary, zero amount, release frees room, lender cannot decrypt another lender's
      pledge, auditor can decrypt total, unauthorized registerAsset reverts, attempt limit.
- [ ] Task 3: Deploy to BSC testnet and run a scripted demo scenario. Record addresses and tx hashes.
- [ ] Task 4: Frontend. Wallet connect with BSC testnet switch. Screens: Attester (register asset),
      Lender (encrypt amount in browser, pledge, decrypt accept or reject), Auditor (decrypt total).
      Deploy to Vercel.
- [ ] Task 5: Loan leg if time allows. Use Zama's mock confidential USDC from the BSC testnet
      registry. Loan transfer amount = select(ok, amount, 0) so a rejected pledge moves nothing.
- [ ] Task 6: Docs. README for judges, architecture diagram, table of what is encrypted and who can
      decrypt, threat model, run instructions.
- [ ] Task 7: Submission kit. 3-minute demo script, X thread draft, HackQuest submission text.

## Zama stack findings (verified 2026-12-16, from docs.zama.org + zama-ai/fhevm-hardhat-template + npm)

- Docs: docs.zama.org/protocol (Zama Protocol, docs version v0.14). Hardhat guide:
  /protocol/solidity-guides/hardhat/. Contract addresses:
  /protocol/solidity-guides/confidential-smart-contracts/configure/contract_addresses.
  Machine-readable registry: github.com/zama-ai/protocol-registry (testnet.json / testnet.md).
- Supported networks via config contracts in `@fhevm/solidity/config/ZamaConfig.sol`:
  `ZamaEthereumConfig` (Ethereum 1, Sepolia 11155111, local), `ZamaPolygonConfig` (137, Amoy 80002),
  **`ZamaBscConfig` (BNB Chain 56, BNB Chain testnet 97, local)**, and
  `ZamaMultiChainConfig` (all of the above). The config constructor calls `FHE.setCoprocessor`
  with the right ACL / FHEVMExecutor / KMSVerifier addresses for `block.chainid` — no addresses
  are hardcoded by us. Answer to the owner's version question: the old single-chain
  `ZamaEthereumConfig` era is over; current `@fhevm/solidity` supports BSC testnet natively via
  `ZamaBscConfig` / `ZamaMultiChainConfig`. Cairn inherits `ZamaMultiChainConfig` (superset that
  includes chainId 97; same addresses as ZamaBscConfig on 97).
- Template (zama-ai/fhevm-hardhat-template, cloned 2026-12-16): **Hardhat v3** project —
  `defineConfig` + `configVariable`, EDR-simulated in-process FHEVM stack via
  `@fhevm/hardhat-plugin-v3` (deploys a cleartext FHEVM stack from `@fhevm/host-contracts-cleartext`
  for tests), viem + `node:test` (not ethers/mocha/chai), deploys via Hardhat Ignition,
  secrets via Hardhat keystore (`npx hardhat keystore set ...`) or env vars.
  Example contract: `FHECounter.sol` inheriting `ZamaMultiChainConfig`.
- IMPORTANT template note: the plugin's `fhevm.helpers.encrypt*/decrypt*` work on development
  networks ONLY (in-process hardhat, `hardhat node`, anvil). On BSC testnet we use the browser/node
  SDK `@zama-fhe/sdk` directly for encryption and user decryption.
- Frontend/client SDK: **`@zama-fhe/sdk` v3.9.2** (released 2026-12-04, works in Node and browser,
  viem/ethers adapters). `@zama-fhe/relayer-sdk` (0.4.5, last) is deprecated/abandoned — confirmed
  on npm: "no longer maintained, use @zama-fhe/sdk".
- OpenZeppelin confidential contracts (ERC-7984): `@openzeppelin/confidential-contracts` 0.5.3
  (npm latest). Needed for Task 5 loan leg.
- npm versions checked 2026-12-16: `@fhevm/solidity` dist-tags latest=0.13.4, next/prerelease
  0.14.9; template pins `^0.14.9` — we follow the template exactly (docs are at v0.14).
- Sepolia FHEVM host addresses (for reference; BSC testnet addresses resolve automatically and will
  be recorded from protocol-registry when Task 3 needs them): ACL 0xf0Ffdc93b7E186bC2f8CB3dAA75D86d1930A433D,
  FHEVMExecutor 0x92C920834Ec8941d2C77D188936E1f7A6f49c127, InputVerifier 0xBBC1fFCdc7C316aAAd72E807D9b0272BE8F84DA0,
  KMSVerifier 0xbE0E383937d564D7FF0BC3b46c51f0bF8d5C311A.

## Decisions log

| # | Decision | Reason |
|---|----------|--------|
| D1 | Commit author `onchaindc <onchaindc@users.noreply.github.com>` | Token owner verified via GitHub API as `onchaindc`; owner rule. |
| D2 | GitHub PAT stored ONLY at sandbox path outside the repo (0600), used via git credential helper; never committed, never printed | Owner rule "never lose the key" + "never commit secrets". |
| D3 | Contracts inherit `ZamaMultiChainConfig` (covers 97) | Docs-verified support for BSC testnet 97; matches template exactly; multichain-friendly. |
| D4 | Node-side scripts use `@zama-fhe/sdk` directly for encrypt/decrypt on BSC testnet | Template README: plugin helpers are dev-network only. SDK works in Node. |
| D5 | Deployer wallet: dedicated key generated for Cairn, kept in contracts/.env (gitignored) | Owner gave no BSC key; generating our own avoids touching owner funds. Address recorded here once funded. |
| D6 | `.env` + dotenv for BSC network config (Hardhat keystore kept as alternative) | Owner rule says use .env and keep .env.example updated. |
| D7 | Scaffold = copy of zama-ai/fhevm-hardhat-template, renamed cairn-contracts, deps pinned via its package-lock | Docs/template are the source of truth for versions; safest config. |

## Task log

### Task 1 — Scaffold + BSC testnet hello world

Status: CODE COMPLETE — on-chain run BLOCKED only by testnet funding (see funding note)

- [x] Docs + template research (see "Zama stack findings" above)
- [x] Scaffold /contracts from fhevm-hardhat-template (Hardhat 3 + viem + node:test + Ignition)
- [x] hardhat.config.ts gains `bscTestnet` network (chainId 97, chainType generic, public RPC,
      PRIVATE_KEY from .env)
- [x] `npm install` + `hardhat build` (solc 0.8.27, cancun) + template mock tests green
      (3 passing) — toolchain sanity confirmed
- [x] scripts/gen-wallet.ts (dedicated deployer; key only in gitignored .env)
- [x] scripts/task1-hello-fhe.ts: client-side encrypt via @zama-fhe/sdk, on-chain write via
      FHECounter.increment, owner decrypt via sdk.decryption.decryptValues; typechecked clean
- [ ] Deploy FHECounter to BSC testnet (`npm run deploy:bsc`), set FHECOUNTER_ADDRESS,
      run `npm run task1` — BLOCKED: deployer has 0 tBNB
- [ ] PLAN.md ticked, committed, pushed

Records:

- Versions installed (package-lock): @fhevm/solidity 0.14.9, @fhevm/hardhat-plugin-v3 0.14.1,
  @fhevm/sdk 0.14.9, @zama-fhe/sdk 3.9.2, hardhat 3.25.0, viem 2.55.19, dotenv 17.4.2,
  solc 0.8.27 (cancun). Node v24.23.0.
- Deployer address: 0xE307A3A6580Fb81C1476db8ED878B3C31AbBaE9B (funding note below)
- Official BSC testnet FHEVM config (embedded in @zama-fhe/sdk chain preset, corroborates docs):
  relayer https://relayer.testnet.zama.org | ACL 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36 |
  KMSVerifier 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB | InputVerifier
  0xDd378841F0125656b97818d9d371e1027Df4c424 | Gateway Decryption
  0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478 | Gateway InputVerification
  0x483b9dE06E4E4C7D35CCf5837A1668487406D955 | Confidential token registry
  0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43 (used in Task 5)
- What broke: none in build/typecheck/test. Faucet automation: official faucet uses hCaptcha +
  WebSocket claim flow — not claimable programmatically; several known API endpoints return HTML.
  Manual funding needed (see next line).
- FUNDING NOTE (owner action, ~2 min): send any tBNB (0.3+ recommended) to
  0xE307A3A6580Fb81C1476db8ED878B3C31AbBaE9B via https://www.bnbchain.org/en/testnet-faucet
  or any BSC testnet faucet. The moment funds land: `npm run deploy:bsc`, put the printed
  address into .env FHECOUNTER_ADDRESS, `npm run task1` — then the deploy tx + decrypt result
  get recorded here. Everything else proceeds without funding.

### Task 2 — Cairn contract + tests (local mock)

Status: NOT STARTED (design fixed in brief; will implement after Task 1 passes)

### Task 3 — Deploy Cairn to BSC testnet + scripted demo

Status: NOT STARTED

### Task 4 — Frontend (/web)

Status: NOT STARTED

### Task 5 — Loan leg (confidential USDC)

Status: NOT STARTED (if time allows)

### Task 6 — Docs

Status: NOT STARTED

### Task 7 — Submission kit

Status: NOT STARTED
