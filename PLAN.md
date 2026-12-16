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

- [x] Task 1: Scaffold + BSC testnet hello world - DONE 2026-12-16 (deployed + encrypted write
      + owner decrypt verified on-chain; see Task 1 log for addresses and tx hashes).
- [ ] Task 2: Cairn contract + tests using the local FHEVM mock. Cover: A accepted, B rejected,
      exact-cap boundary, zero amount, release frees room, lender cannot decrypt another lender's
      pledge, auditor can decrypt total, unauthorized registerAsset reverts, attempt limit.
      [x] DONE 2026-12-16 - 9/9 Cairn cases green (12/12 with template tests).
- [x] Task 3: Deploy to BSC testnet and run a scripted demo scenario. Record addresses and tx hashes.
      [x] DONE round 1 2026-12-16 (Task 1 on-chain proof + Cairn 0x47b8cf43...; registry retired D19).
      [x] DONE round 2 2026-12-17 with wallet set 3 (D23): fresh registry 0x7fdf15eb5d3f93d2792b0f71b42ce4bdd012a97f,
          scripted demo ran end to end, all tx hashes recorded in the Task 3 log + demo-results.json + replay.
- [x] Task 4: Frontend. Wallet connect with BSC testnet switch — WalletConnect (primary) + injected
      browser wallet. Screens: Attester (register asset), Lender (encrypt amount in browser, pledge,
      decrypt accept or reject), Auditor (decrypt total). Live preview hosted; Vercel steps below.
      [x] 2026-12-17: WalletConnect wired as the wallet infra (see "WalletConnect integration" log).
      [x] 2026-12-17 (2): Gold ledger rebuild per owner spec — home = live demo with server-held
      demo wallets + replay fallback; see "Gold ledger UI rebuild" log for env vars and follow-ups.
- [x] Task 5: Loan leg - DONE 2026-12-16 (6/6 loan-leg tests green, 18/18 total). Transfer
      amount = select(ok, amount, 0) exactly; rejected pledge moves nothing; release refunds.
- [x] Task 4.5 (2026-12-17): contract audit + UI hardening pass — 3 findings fixed (one HIGH),
      regression test added (19/19 green), frontend rebuilt firm/professional, redeployed.
      See "Audit + UI rebuild" log below.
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
| D8 | Live demo hosted on ZCode Sites preview (https://cairn-registry-ml3p.zai-ai.site) instead of Vercel for now | No Vercel credentials in this environment (truly blocked); competition needs a working demo URL. Vercel steps documented in Task 4; same repo deploys there unchanged (next.config has output:standalone which Vercel ignores). |
| D9 | Loan leg calls Zama's deployed cUSDCMock through a minimal local IERC7984 interface; MockCUSDC.sol exists only as a local-mock test fixture | OZ confidential-contracts 0.5.3 pins @fhevm/solidity 0.11.1 (clashes with the mandated 0.14.9); interface-level integration avoids compiling any token and keeps "no custom token" honest. |
| D10 | Deployments go through scripts/deploy-direct.ts (plain viem); Ignition modules kept for managed environments | hardhat ignition deploy hung before broadcasting on the public BSC testnet RPC (verified nonce 0); direct deploy is reliable and cheap at 0.1 gwei. |
| D11 | Web config bakes the deployed Cairn address (0x47b8cf43...) as the DEFAULT in lib/config.ts; NEXT_PUBLIC_CAIRN_ADDRESS only overrides | The first preview deploy shipped with the env var empty, so every role screen showed a config banner ("nothing works"). Testnet address is public data; baking it removes the whole class of misconfiguration. |
| D12 | Audit fixes stay backward-compatible (no storage/layout change); wrap guard folds into the encrypted accept bool | Avoids redeploying a fresh registry for the demo; no leak added — comparisons combine inside FHE. (Superseded on 2026-12-17: the registry IS being redeployed after the wallet loss, so the round-2 fixes are free to use new custom errors.) |
| D13 | Demo wallet set 2 generated (deployer/attester 0x604d2539B9Bf5bb2Bf0A87D601587C5f28Db42Cb, auditor 0x4C82A46c4e00271Ef7Be8D3A6b704B5FafD2C5e4, lenderA 0x051696e5815A15a26a50FfF781f6E6f738c6E283, lenderB 0x961BB96698f3a2C8f4Fb52ebeBfAfAaA6eec2A4F); keys live only in gitignored contracts/.env | Set 1's keys were lost with the recycled sandbox (gitignored files are not restored across recycles); ~0.04 tBNB on the old four addresses is stranded testnet money. Old FHECounter + old Cairn stay deployed but the old registry is retired (attester key lost). |
| D14 | WalletConnect (@walletconnect/ethereum-provider 2.26.2) is the app's primary wallet infra; injected browser wallet stays as fallback; NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID enables WC, and without it the app shows a clear setup banner instead of crashing | Owner directive "use walletconnect as our wallet infra". The WC relay requires a per-app project ID (free account at cloud.walletconnect.com) which only the owner can create; everything else is wired. |
| D15 | Fund ONLY the new deployer/attester (≈0.03 tBNB); the operator scripts transfer tBNB from the deployer to lenderA/lenderB before the demo (auditor decryption is an off-chain KMS call and needs no gas) | Minimizes owner faucet trips and avoids repeating the "forgot one wallet" funding round. |
| D16 | Home = live demo first (no wallet needed). Demo wallet keys live ONLY in server env vars (DEMO_ATTESTER_KEY, DEMO_LENDER_A_KEY, DEMO_LENDER_B_KEY, DEMO_AUDITOR_KEY) and drive /api/demo/* route handlers; the browser only ever sees the acting lender's accept/reject, the auditor total, and tx hashes. Each session gets a random asset id; per-IP rate limits: session 6/10min, pledge 12/10min, total 30/10min; sessions TTL 2h, max 64 | Owner spec "server routes hold demo wallet keys... keys are never sent to the browser"; rate limiting stops burning the demo wallets' tBNB. Server-side encrypt/decrypt uses the exact Node SDK pattern proven in Task 1/Task 3 scripts (@zama-fhe/sdk/node + node() relayer). |
| D17 | Top bar has TWO buttons: gold "Use my wallet" (WalletConnect, primary) + muted "Browser wallet" (injected fallback) | Owner directive "use walletconnect as our wallet infra" stays primary; a single button would trap desktop MetaMask users inside the WC QR modal. One-button deviation recorded here on purpose. |
| D18 | Replay mode ships with recorded=false until Task 3's scripted run lands; `cd web && npm run replay:build` converts contracts/demo-results.json into web/lib/replay-data.json | No demo tx hashes exist yet (keys lost, D19) and inventing hashes is forbidden; the button explains that honestly instead of showing dead or fake data. |
| D19 | Set-2 demo wallet keys are LOST AGAIN (gitignored contracts/.env did not survive the sandbox recycle; only .env.example remains in the repo). The owner's "all funded" applies to the set-2 addresses in D13, so those tBNB are stranded unless the keys are recovered. The live demo and a fresh recorded run need wallet set 3 whose attester address matches a (re)deployed registry | Same failure mode as D13. Recovery checklist lives in the "Gold ledger UI rebuild" log below. |
| D20 | Design tokens fixed to the owner's gold ledger spec: bg #0B0B0A, surface #141413, line #26241F, stones #3A3731/#4A463F/#55504A, text #F2EFE6, muted #9A958A, gold #FFD208 as the only accent (primary buttons, active tab, cap line), reject red #E5634D for rejections only, paper #F4EFE2 / ink #1B1A17 / stamp #B3402C for result cards only. Fonts via next/font/google: Fraunces (headings), IBM Plex Sans (body), IBM Plex Mono (addresses/ciphertext). 12px radius, 1px lines, no gradients, no glow, no heavy shadows, favicon = gold stones SVG | Owner spec, strict. Green has been removed everywhere (the old emerald palette is gone). |
| D21 | Explorer links switched to testnet.bscscan.com for every tx (home demo, replay, role screens, header address chip) | Owner spec: "Show a BscScan link for every transaction"; replaces testnet.bnbchain.org. |
| D22 | Web lint = `next lint` with eslint-config-next 15.5.31 + eslint 9.39.5 (a deprecation warning prints, functional on Next 15) | Owner asked for "build and lint"; flat-config ESLint CLI migration deferred to a quiet day. |
| D23 | Wallet set 3 generated (deployer/attester 0x2151fCBCA663B4129daCF4aceB380c708796d4f6, auditor 0x04345c1E68a96083F703c63B57Be82b3Fa3B6EAb, lenderA 0xD3F97fbe6f5D28e8310Fd6Fe7B00B66Ed927DaA0, lenderB 0x6121DEfD704FA4d1F1518653B7b545493Eaff97a). Owner funds ONLY the deployer/attester; scripts/fund-lenders.ts splits a 0.005 tBNB stipend to each lender; auditor needs no funds. Keys are handed to the owner in a download file (cairn-demo-keys-set3.txt) to store outside the sandbox, and copied into web/.env.local for local dev | Two wallet sets were already lost to sandbox recycles (D13/D19); the handoff file makes the owner the durable copy. Single-fund + distributor means one faucet trip instead of three. The four roles must be four DIFFERENT addresses because the demo's privacy story (two independent lenders, role-gated attester/auditor) is enforced per-address by the contract. |
| D24 | Round 2 skips the Task 1 FHECounter redeploy + hello-world run: the on-chain encrypted-write/decrypt proof already exists from round 1 (0x72d77328..., see Task 1 log), so burning set-3 gas to repeat it adds no information. Only the role-critical registry is redeployed. Also recorded: demo-scenario.ts completes all steps and writes demo-results.json but the node process does not exit on its own (SDK/KMS keepalive holds the event loop); treat a silent hang after the DEMO OK file write as success and kill it | Saves budget (owner funded 0.025 tBNB, not 0.05) and avoids a redundant 10-minute wait. The quirk affects only interactive runs, not CI or the web routes. |
| D25 | Top bar is logo + "BSC testnet" pill + one gold "Use my wallet" button. It opens `/wallet`, a wallet hub with WalletConnect and browser-wallet choices plus links to the real Attester, Lender and Auditor screens. Every not-connected role screen also offers both connect paths and a "Try the live demo" button. D17's two header buttons are retired. | Owner spec for the top bar and wallet mode; one entry keeps home demo-first and gives phone users a clear path. |
| D26 | Demo privacy and ledger fixes: lender results live per tab and render only in the matching tab, so switching to Lender B never shows Lender A's result. The auditor total is revealed only on the Auditor tab and the stack label returns to "total pledged: hidden" elsewhere. Any new pledge clears the cached total. A Session transactions ledger keeps a BscScan link for register and every pledge; rows name the action only, not the outcome. | Owner spec: nothing about other lenders' amounts or outcomes is shown, and every transaction gets a BscScan link. |
| D27 | Rejected-stone slide tightened to 400ms with cleanup at 460ms; `prefers-reduced-motion` disables the slide (computed animation name `none`, verified). Non-stamp labels are sentence case; only the ACCEPTED and REJECTED stamps stay uppercase. | Owner spec and copy rules. |
| D28 | Demo input checks match the server bound (1 to 1,000,000 whole units) before fetch. NotConnected capitalizes the role name. Server asset ids use 32 random bytes from `node:crypto` instead of a timestamp plus `Math.random` string. | Consistent friendly errors and stronger per-session asset ids. |
| D29 | No new env var names in this pass. The server-side SDK encrypt/decrypt path stays as in D16. Replay now uses the real Task 3 round-2 run (recorded=true, 5 steps, real tx hashes) merged from main. Vercel CLI is logged out in this sandbox; a claimable temporary deployment was created on Vercel instead of a production redeploy. | Owner requires real hashes in replay and a Vercel redeploy; the real run is now in the repo, and no Vercel credentials are available for the production project. |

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
- [x] Deployed + on-chain hello world verified (see records below); PLAN.md ticked, committed, pushed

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
- ON-CHAIN RESULTS (2026-12-16, funded with 0.01 tBNB at 0.1 gwei):
  - FHECounter @ BSC testnet: 0x72d7732863257598ba858adc0cf85ef1efab48a2 (deploy tx = deployer
    nonce 1 via scripts/deploy-direct.ts; Ignition hung on the public RPC and was bypassed)
  - increment tx #1: 0xb6de415dc522d38b919935d4334603a3567d82afd000bfe4f94a31188b931e46
    (block 148832364) -> handle 0x07b3f77f...00610400, owner decrypted 42
  - increment tx #2 (idempotent rerun): 0xce32de2befed8bcafcf152e93d42022f838367a1a22ab34db8c444244985a97f
    (block 148833072) -> 42 -> 84, owner decrypted both
  - Cairn @ BSC testnet: 0x47b8cf43927dd5f6f85f1a0d1d929c9570953fda (auditor = 0xe3F4...0C48)
  - FUNDING STILL NEEDED (owner, small): ~0.01 tBNB EACH to auditor 0xe3F4711BDbc65728d9fF67b5a0F237E1AdCd0C48,
    lenderA 0x7D1fC11E8A3709D259e233e40BdB2D1F5A67446d, lenderB 0x87d45Ba1a25156798ee3d7C2b148e36d92C81857
    (attester already funded). The moment they land: `npm run demo:bsc` runs Task 3's scripted
    demo end-to-end and its tx hashes get recorded here.
- What broke: (1) `hardhat ignition deploy` hung before broadcasting on the public RPC (nonce stayed
  0); replaced by scripts/deploy-direct.ts (plain viem deploy) — recorded as decision D10; the
  Ignition modules remain for managed hosting. (2) euint32 user-decrypts to a JS number (euint64 to
  bigint): normalize with BigInt() before comparing. (3) duplicate AUDITOR_ADDRESS= lines in .env:
  dotenv takes the LAST one - gen-wallet now rewrites in place.

### Task 2 — Cairn contract + tests (local mock)

Status: DONE 2026-12-16 — 9/9 required cases pass (12/12 with template tests)

- [x] contracts/Cairn.sol — roles: attester (immutable, deployer), auditor (immutable ctor param),
      lenders (any address). registerAsset / pledge / releasePledge exactly per brief:
      accepted = select((total+amount) <= cap, amount, 0); total and per-lender cumulative pledge
      only grow by `accepted`; events carry handles (PledgeAttempted, PledgeReleased,
      AssetRegistered). Encrypted getters return handles; decryption enforced by ACL.
- [x] Anti-probing: ATTEMPT_FEE = 0.001 BNB per pledge attempt, MAX_ATTEMPTS = 5 per lender per
      asset (reverts beyond); fees accrue to the contract, attester-only withdrawFees. Attempts
      are NOT reset on release. Full analysis lives in the threat model (Task 6).
- [x] test/Cairn.ts (node:test + FHEVM mock): A accepted / B rejected / exact-cap boundary /
      zero amount / release frees room / lender cannot decrypt another lender's pledge or the
      total / auditor decrypts total / unauthorized registerAsset reverts / attempt limit + fee
      accounting / unregistered asset reverts.
- [x] ignition/modules/Cairn.ts (auditor from AUDITOR_ADDRESS, defaults to deployer)
- [x] Demo wallets: deployer/attester 0xE307A3A6580Fb81C1476db8ED878B3C31AbBaE9B, auditor
      0xe3F4711BDbc65728d9fF67b5a0F237E1AdCd0C48, lenderA 0x7D1fC11E8A3709D259e233e40BdB2D1F5A67446d,
      lenderB 0x87d45Ba1a25156798ee3d7C2b148e36d92C81857 (keys in gitignored .env only)
- What broke / lessons:
  1. User decryption requires the DAPP CONTRACT itself to be authorized on each handle the SDK
     asks the KMS to sign (mock error: "Dapp contract ... is not authorized to user decrypt
     handle ..."). Fix: FHE.allowThis(ok) + FHE.allowThis(accepted) in pledge.
  2. Decrypting an uninitialized (all-zero) handle throws "Handle is not initialized" — for a
     lender that has never pledged, tests assert the zero handle instead of decrypting.
  3. accruedFees is contract-wide; test expectations must count prior tests' pledges.
  4. node:test runs `it` blocks strictly in declaration order; the fee test reads accruedFees
     before its own pledges.
- Command: `npm test` (in contracts/) — no funds needed; mock network is in-process.

### Task 3 — Deploy Cairn to BSC testnet + scripted demo

Status: DONE (round 2, 2026-12-17, wallet set 3). The demo story holds on-chain with real txs.

- Registry (round 2, ACTIVE): **0x7fdf15eb5d3f93d2792b0f71b42ce4bdd012a97f** — deployer/attester
  0x2151fCBCA663B4129daCF4aceB380c708796d4f6, auditor 0x04345c1E68a96083F703c63B57Be82b3Fa3B6EAb
  (both set in the constructor; Cairn.sol ctor takes the auditor).
- Deploy tx + gas: deploy cost 0.00027 tBNB at 0.1 gwei (eth_gasPrice 0x5f5e100 on publicnode).
- Funded by the owner with 0.025 tBNB (less than the 0.05 estimate — budget managed per D24:
  no FHECounter redeploy). fund-lenders.ts sent 0.005 tBNB to each lender:
  - lenderA top-up tx 0x048cbd2d83e66f1d937f48f490f81e4a0d11f38df69665063522af716d1f8e2f
  - lenderB top-up tx 0xc403d41836e2c5ac342428b20170a7680897709fccd7fcf6f9a3c6a04f176a2e
- Scripted run (`npm run demo:bsc`), assetId 0x4158a4901d6c7f9d0c1b46e3c59769fcf7b603c2a487bc88c07484bc3b24f129,
  written to contracts/demo-results.json and consumed by the web replay (`npm run replay:build`):
  1. Attester registers asset, encrypted cap 100:
     tx 0x8f59e846b470ce44f37e9c77abcdc0ba6db008df6ce446d0189e969e2e592f2f (success)
  2. Lender A pledges 60 -> ACCEPTED, acceptedAmount 60:
     tx 0xbe269c85e19ed8354c48721563eb100d186d3242ae9003d600e16849a70ee6ae
  3. Lender B pledges 60 -> REJECTED, acceptedAmount 0 (nothing moved):
     tx 0x77a8e9af5c834adeac97a31c63ea7154bba9d05489f404d94dae1c0e9fabd4ed
  4. Lender B tries to read Lender A's pledge -> blocked by the ACL.
  5. Auditor decrypts running total -> 60. "DEMO OK".
- Balances after the run: deployer 0.0147 tBNB, lenderA 0.0039, lenderB 0.0039 (each lender paid
  one 0.001 fee + gas; ~3 more pledge attempts each before a top-up is needed — send 0.005 tBNB
  to the lender addresses in the keys handoff file; the app degrades to the friendly
  out_of_funds message + replay offer when they run dry).
- Web wiring after the run: replay-data.json rebuilt (recorded=true, real txs + BscScan links),
  lib/config.ts default registry address + DEPLOY_RECORDS switched to set 3, web/.env.local got
  DEMO_CAIRN_ADDRESS, keys handoff file updated with the registry address.

Round 1 (retired): registry 0x47b8cf43927dd5f6f85f1a0d1d929c9570953fda, FHECounter
0x72d7732863257598ba858adc0cf85ef1efab48a2 (Task 1 on-chain proof — still valid, still linked).
Set-1 attester key was lost (D13); the round-1 registry is dead weight, kept for the record.

- [x] scripts/demo-scenario.ts — full demo story, re-runnable (unique assetId per run):
      attester registers encrypted cap 100 -> lender A pledges 60 (decrypts accept + accepted=60)
      -> lender B pledges 60 (decrypts reject + accepted=0) -> B attempts to read A's pledge and is
      blocked by ACL -> auditor decrypts running total = 60. Writes contracts/demo-results.json
      with every tx hash; fails loudly if any assertion of the story breaks.
- [x] npm scripts: `deploy:cairn:bsc` (Ignition, auditor from AUDITOR_ADDRESS) and `demo:bsc`
- [x] Run (round 2, 2026-12-17): deploy-direct with CONTRACT_NAME=Cairn -> fund-lenders 0.005 ->
      demo:bsc. All txs recorded above and in demo-results.json; replay built from the real run.

### Task 4 — Frontend (/web)

Status: BUILT — app complete and `next build` green; hosting step below

- [x] /web: Next.js 15 + TypeScript + Tailwind v4, dark UI, mobile friendly (single-column role
      screens, sticky header, no raw RPC/stack-trace errors — friendly one-liners only)
- [x] Wallet connect with BSC testnet switch (auto-add chain 97 when missing), injected
      MetaMask/Binance Wallet via EIP-1193
- [x] Screens: Attester (generate asset id, browser-encrypt cap, register), Lender (asset check,
      browser-encrypt amount, pledge with attempt fee, decrypt own accept/reject + accepted amount
      + attempts left, release), Auditor (decrypt running total + cap). Home page = pitch + demo
      story cards.
- [x] SDK wiring: @zama-fhe/sdk 3.9.2 via viem adapter, web() relayer, bscTestnet chain preset,
      lazy dynamic import (client-only); all decryption through sdk.decryption.decryptValues
- [x] web/.env.example (NEXT_PUBLIC_CAIRN_ADDRESS, NEXT_PUBLIC_BSC_RPC, NEXT_PUBLIC_CHAIN_ID)
- [x] `npm run build` — 4 static routes, typecheck clean
- [x] Hosting (D8): no Vercel credentials were provided, so the live demo is published on a
      ZCode Sites preview: **https://cairn-registry-ml3p.zai-ai.site** (health check 200 on
      deploy, 2026-12-16). Vercel remains the competition target — exact steps below; deploy the
      same repo there and the preview can be retired. The role screens show a configuration
      notice until NEXT_PUBLIC_CAIRN_ADDRESS is set (needs Task 3 deployment).
      Set NEXT_PUBLIC_CAIRN_ADDRESS on the host once Task 3's deployment lands.
- Vercel (owner, 2 commands): `cd web && npx vercel` then
  `vercel env add NEXT_PUBLIC_CAIRN_ADDRESS` (value = Cairn contract address on 97),
  `vercel env add NEXT_PUBLIC_BSC_RPC` (https://bsc-testnet-rpc.publicnode.com),
  `vercel env add NEXT_PUBLIC_CHAIN_ID` (97), then `npx vercel --prod`.

### Task 5 — Loan leg (confidential USDC)

Status: DONE 2026-12-16 — 6/6 loan-leg scenarios pass (18/18 tests total)

- [x] contracts/Cairn.sol extended: `setLoanToken` (attester, one-shot) wires the confidential
      loan token (Zama's mock confidential USDC on BSC testnet); `pledgeWithLoan` escrows exactly
      `accepted = select(ok, amount, 0)` via `IERC7984.confidentialTransferFrom` — a rejected
      pledge transfers the encrypted zero and moves nothing; `releasePledge` refunds the escrowed
      amount (contract is its own implicit ERC-7984 operator).
- [x] contracts/MockCUSDC.sol: TEST FIXTURE ONLY mirroring the ERC-7984 surface for the local
      FHEVM mock (product/demo uses Zama's deployed cUSDCMock - address to be taken from
      zama-ai/protocol-registry testnet.json at deploy time and passed to setLoanToken).
- [x] test/CairnLoan.ts: escrow on accept / nothing moves on reject / refund on release /
      zero-amount no-op / atomic rollback when lender never approved the contract as operator /
      setLoanToken guards.
- What broke / lessons:
  1. @openzeppelin/confidential-contracts 0.5.3 pins @fhevm/solidity 0.11.1 -> would clash with the
     docs-mandated 0.14.9 stack. Decision D9: integrate at the interface level (minimal IERC7984),
     never compile a token ourselves.
  2. Cross-contract FHE ACL: the token contract runs FHE ops on the handle Cairn passes in, so
     Cairn must FHE.allow(accepted/refund, loanToken) before the external call.
  3. A holder is implicitly its own ERC-7984 operator (OZ impl), which is what makes the
     contract's self-refund work without extra approvals.
  4. Test fixtures also need a config base contract (ZamaMultiChainConfig) or every FHE op reverts
     on the mock.
- Loan-leg frontend UI: intentionally not built (registry is the judged core; the loan leg is
  contract-complete and tested). Recorded as known scope cut.

### Task 6 — Docs

Status: NOT STARTED

### Task 7 — Submission kit

Status: NOT STARTED

### Audit + UI rebuild — 2026-12-17

Status: DONE — 19/19 tests green, app rebuilt and redeployed

#### Contract audit findings (all fixed in contracts/Cairn.sol)

1. **AUDIT-1 (HIGH) — euint64 wrap overflow in `_doPledge`.** `FHE.add(total, amount)` is modulo 2^64:
   a lender could encrypt `amount = 2^64 - total + margin`; the wrapped sum passes `(total+amount) <= cap`
   and a bogus huge `accepted` poisons the ledger (release would then wrap the total again; the loan leg
   would try to move a nonsense amount). **Fix:** `ok = and(le(newTotal, cap), ge(newTotal, amount))` —
   `newTotal < amount` happens exactly when the add wrapped. Zero leakage; regression test added
   (`rejects an overflow-wrapped pledge...`) proving total stays 60 after an attack that would have
   "accepted" under the old code.
2. **AUDIT-2 (LOW) — overpaid attempt fee locked forever.** Contract kept all of `msg.value` but accrued
   only ATTEMPT_FEE, so any overpayment could never be withdrawn. **Fix:** `accruedFees += msg.value`.
3. **AUDIT-3 (INFO) — `setLoanToken` emitted no event.** **Fix:** `LoanTokenSet` event added.

Also re-verified as SAFE during the audit: checks-effects-interactions in pledgeWithLoan/withdrawFees,
attemptsLeft underflow (capped in _doPledge), releasePledge invariant (total >= pledged holds once
AUDIT-1 is fixed), lender isolation of decryption rights, no attempt-counter reset on release.

#### Web app rebuild (fixes: "nothing works", buttons dead, no sections, page dancing)

Root cause of "nothing works": the previous preview was built WITHOUT NEXT_PUBLIC_CAIRN_ADDRESS, so all
role screens showed a config banner. Fixed per D11 (baked default) + .env.local for builds.

- **Firm UI:** all entry animations removed (no animate-fade-up, no transforms, no zoom, no parallax);
  hover feedback is color-only; header is solid (no backdrop-blur); `overflow-x: clip` on html/body;
  long hex uses break-hex wrapping; only z-index in the app is the sticky header (z-10); no overlays.
- **Shared wallet state:** new lib/wallet-context.tsx — single WalletProvider for the whole app (the old
  per-component hook created independent state per component and could go stale between header and page);
  connect/switch failures now surface in a dismissible banner under the header instead of dying silently
  as unhandled promise rejections (this is why buttons previously looked dead).
- **Role gating actually wired:** attester screen checks `attester()` on-chain, auditor checks `auditor()`
  on-chain, lender is open to any connected wallet. RoleGate was dead code before.
- **Addresses everywhere:** home page has a "Live deployment" section with the registry address (+ copy +
  explorer), FHECounter reference, and all four demo wallets with explorer links and copy buttons.
  Private keys are never displayed (they stay in gitignored contracts/.env).
- **Working flows:** attester stores the last registered assetId in localStorage; lender/auditor offer
  "Use last registered asset"; explicit validation messages (empty/invalid inputs) instead of raw BigInt
  crashes; every async button is try/catch'd with friendly copy; attempts-left view on the lender screen.
- Verified with Playwright: mock EIP-1193 provider injected; attester gate passes / auditor gate correctly
  rejects; horizontal overflow = 0px on all pages at 1440px and 390px; zero console/page errors.
- Redeployed: **https://cairn-registry-ml3p.zai-ai.site** (health 200 on all 4 routes, contract address
  visible in served HTML; deployment id 2133231351743148032, 2026-12-17).

What broke during the rebuild: an Edit accidentally gutted the lender `useLastAsset` helper — caught on
the next typecheck pass and restored; final `tsc --noEmit` + `next build` clean.

**Funding round 1 note (2026-12-17):** the owner funded the set-1 wallets, but set 1's private keys
were lost with the sandbox recycle (see D13). Funds on the four set-1 addresses are stranded testnet
money. Round 2 funding request (D15): ONE transfer of ~0.03 tBNB to the new deployer/attester
**0x604d2539B9Bf5bb2Bf0A87D601587C5f28Db42Cb** — the operator scripts then distribute to lenders,
redeploy the registry, and run the scripted demo. Auditor needs nothing.

### Round-2 audit + WalletConnect — 2026-12-17

Status: DONE — 21/21 tests green (2 new regression cases), web build + typecheck clean, Playwright
smoke check clean (0 console errors, 0px horizontal overflow on all routes at 1440px and 390px).

#### Contract audit round 2 (all fixed in contracts/Cairn.sol)

Re-verified the full contract line by line after the round-1 fixes. Two new findings, both LOW/UX
(the HIGH class from round 1 is closed):

1. **AUDIT-4 (LOW) — `releasePledge` by a lender that never pledged.** The call was a gas-wasting
   no-op that still emitted `PledgeReleased` with an unchanged total (confusing for indexers and
   users). **Fix:** `NothingToRelease` custom error keyed off the existing cleartext `attempts`
   counter (`attempts == 0` ⇔ never pledged) — no storage-layout change. Regression test added
   (`reverts releasePledge for a lender that never pledged on the asset`).
2. **AUDIT-5 (LOW) — `pledgeWithLoan` with no loan token wired** failed as an obscure returndecode
   error against `address(0)` (the whole pledge reverts, fee included, by design — but the reason
   was opaque). **Fix:** explicit `LoanTokenNotSet` custom error at function entry. Regression test
   added (`reverts pledgeWithLoan when no loan token has been wired`, verifies zero attempts leak
   into state).

Also re-verified SAFE: checks-effects-interactions in pledgeWithLoan/withdrawFees/releasePledge,
wrap guard (AUDIT-1) semantics incl. amount=0, fee accounting incl. overpayment (AUDIT-2), attempt
cap + no reset on release, ACL grant matrix (lender: own decision/accepted/pledge only; attester +
auditor: cap and total; no cross-lender grants).

#### WalletConnect integration (owner directive: "use walletconnect as our wallet infra")

- Dependency: `@walletconnect/ethereum-provider` **2.26.2** (npm latest, released 2026-12-14),
  pinned exact. Standalone EIP-1193 provider — no appkit, no extra theming layers.
- `web/lib/wallet.ts` rewritten: one ACTIVE provider abstraction (`setActiveProvider` /
  `getActiveProvider`) shared by React context and non-React layers (viem wallet client, Zama SDK
  binding); `connectWalletConnect()` (init once per page load, adopt persisted session or open the
  built-in QR modal); `restoreWalletConnect()` (silent session restore from localStorage, no relay
  pairing opened on load); `disconnectWallet()` (WC session teardown); `chainIdOf` /
  `ensureChainOn` / `accountsOn` all provider-agnostic (work identically injected or relayed).
- `web/lib/wallet-context.tsx`: `connect(kind)` for both kinds, `switchChain()` extracted (used by
  the RoleGate "wrong network" screen), `disconnect()` tears down WC properly, `walletKind` +
  `connectingKind` exposed for the UI; persisted WC sessions are restored on load.
- `web/lib/zama.ts`: viem `walletClient` (tx sending + SDK binding) now binds to the ACTIVE
  provider — WC users sign through the relay like injected users do.
- `web/components/ConnectButton.tsx`: two always-visible buttons in normal flow (no dropdown, no
  overlay): **WalletConnect** (primary, emerald) and **Browser wallet**; connected state shows a
  WC chip, the address (explorer link), network-switch prompt, and a Disconnect button.
- Unconfigured WC (no project ID yet, D14): clicking WalletConnect shows a dismissible banner with
  the exact setup steps; nothing crashes; injected path unaffected.
- Verified by Playwright (`scripts/wc-smoke.py`): both buttons render; WC-without-project-id banner
  appears; new demo wallet addresses on the home page; old set-1 addresses gone; 0 console errors;
  0 page errors; 0px horizontal overflow on /, /attester, /lender, /auditor at 1440px and 390px.
- Owner TODO (2 minutes, D14): create a project at cloud.walletconnect.com, then set
  `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (locally in web/.env.local and on the host) and redeploy
  the web app. Everything else is ready.
- Live preview redeployed with this build: **https://cairn-registry-ml3p.zai-ai.site** (deployment
  id 2133288265160228864, health check 200; served HTML verified to contain the WalletConnect +
  Browser wallet buttons and the set-2 deployer address). The old Cairn address remains baked as
  the registry default until the set-2 deployment lands (see Task 3 round 2).

### Gold ledger UI rebuild (owner spec) — 2026-12-17

Status: DONE — `next build` + `next lint` + `tsc --noEmit` all green. Playwright verification:
0 console errors, 0 page errors, 0px horizontal overflow on /, /lender, /attester, /auditor at
BOTH 390px and 1280px. The full demo UX (register -> A accepted -> B rejected -> auditor total ->
friendly no-keys error) was driven in a real browser with test-time mocked /api/demo/* responses
(no mocks shipped) and screenshotted: gold ACCEPTED stamp, red REJECTED stamp with the dashed red
stone sliding off the 400ms slide, frosted stones with dots + lock, auditor total card, and the
friendly error card offering replay. /contracts untouched.

- Design system (D20): tokens in web/app/globals.css via Tailwind v4 @theme; Fraunces /
  IBM Plex Sans / IBM Plex Mono via next/font/google; app/icon.svg favicon (gold stones);
  components/Logo.tsx inline SVG logo replaces the green "C" box; 12px radius cards, 1px lines,
  no gradients/glow/heavy shadows; NO green anywhere; paper styling only on result cards
  (components/PaperResult.tsx); gold only on primary buttons / active tab / cap line.
- Home = live demo (D16): hero "One asset. One claim." + the owner's one-line explainer;
  DemoPanel (components/demo/DemoPanel.tsx) with CairnStack SVG centerpiece (base pile = asset,
  one fixed-size frosted stone per accepted pledge, size never encodes amount, dashed gold cap
  line labeled "cap, encrypted", "total pledged: hidden" label, rejected stone slides off with
  prefers-reduced-motion honored); segmented tabs Lender A / Lender B / Auditor (stacked on
  mobile, three columns on desktop); paper result cards with ACCEPTED/REJECTED stamps and one
  plain sentence; "Start new demo" resets to a fresh asset with encrypted cap 100; panel labeled
  "Demo wallets, testnet only"; BscScan link on every tx (register, each pledge); nothing about
  other lenders' amounts is ever displayed or sent.
- Server demo engine (web/lib/demo/server.ts + app/api/demo/{session,pledge,total}/route.ts):
  keys from server env only, viem wallet clients from private keys, ZamaSDK per wallet
  (@zama-fhe/sdk/node, node() relayer — the Task 1/Task 3 pattern), session store in memory
  (TTL 2h, max 64, busy lock against double-send), sliding-window per-IP rate limits
  (session 6/10min, pledge 12/10min, total 30/10min), amount sanity bounds, friendly error codes
  only (no_keys / out_of_funds / rate_limited / no_session / bad_request / chain_error) — raw RPC
  errors never reach the browser. Verified live: without keys the routes return 503 + friendly
  message; the UI shows the message and offers replay.
- Replay mode (D18): "Watch recorded run" plays the real Task 3 scripted run with actual tx
  hashes + BscScan links once one exists. Data pipeline: contracts/scripts/demo-scenario.ts
  writes contracts/demo-results.json -> `cd web && npm run replay:build`
  (web/scripts/build-replay.mjs) -> web/lib/replay-data.json. Until then the button says honestly
  that the recording lands with the first scripted run. Out-of-funds / failed live calls fall
  back to the same replay offer.
- Wallet mode (D17): "Use my wallet" (gold, WalletConnect primary) + "Browser wallet" secondary
  in the top bar; auto add/switch to BSC testnet 97; WC sessions restore silently; role screens
  (Attester/Lender/Auditor) restyled, share a RoleNav segmented tab row, and every gate state
  (not connected, wrong network, wrong role, unconfigured contract) now offers a one-sentence
  explainer + "Try the live demo" — no dead ends.
- Copy rules: sentence case everywhere, buttons start with verbs, no em dashes in user-facing
  strings (layout metadata + WC metadata description included), no "zero disclosure" /
  "seamless" / "unlock" taglines, errors say what happened and what to do next. "Who can see
  what" table and a short "Limits" note on the home page; footer = GitHub repo, registry contract
  BscScan link, threat model link, "Built on Zama Protocol and BNB Smart Chain".
- Mobile: designed at 390px first; 0px overflow at 390px and 1280px; inputs are 16px+ font;
  buttons/chips 44px+ tap targets (small header chips shrink on desktop only).
- Versions: next 15.5.31, eslint 9.39.5 + eslint-config-next 15.5.31, @zama-fhe/sdk 3.9.2,
  @walletconnect/ethereum-provider 2.26.2, viem 2.58.13 (package-lock updated; npm install run).

#### Env vars to set on the host (Vercel, owner)

Public (project settings -> Environment Variables, all environments):

- NEXT_PUBLIC_CAIRN_ADDRESS=0x7fdf15eb5d3f93d2792b0f71b42ce4bdd012a97f   (optional; baked default)
- NEXT_PUBLIC_BSC_RPC=https://bsc-testnet-rpc.publicnode.com
- NEXT_PUBLIC_CHAIN_ID=97
- NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=<your project ID from cloud.walletconnect.com>

Server-only demo wallet keys (mark as Sensitive; used ONLY by /api/demo/* route handlers):

- DEMO_ATTESTER_KEY=<0x-prefixed private key of the registry's attester>   (must match on-chain attester)
- DEMO_LENDER_A_KEY=<0x-prefixed private key, funded with >=0.005 tBNB>     (pays 0.001 tBNB fee per pledge)
- DEMO_LENDER_B_KEY=<0x-prefixed private key, funded with >=0.005 tBNB>
- DEMO_AUDITOR_KEY=<0x-prefixed private key of the registry's auditor>     (no gas needed, just must match)

Optional overrides: DEMO_CAIRN_ADDRESS (use when a new registry is deployed), DEMO_BSC_RPC.

Deploy: `cd web && npx vercel` (link once) then set the vars above, then `npx vercel --prod`.
The API routes declare runtime nodejs; output:"standalone" is ignored by Vercel. Without the
DEMO_* keys the app still builds and works: the home demo shows the friendly "not configured"
card and everything else (replay offer, wallet mode) is unaffected.

#### Recovery checklist for the live demo (needs a /contracts turn — owner must green-light)

1. Generate wallet set 3 (contracts/scripts/gen-wallet.ts); store keys in contracts/.env AND
   copy them into the host env vars above immediately (do not let a sandbox recycle strand them).
2. Redeploy the Cairn registry with the new deployer as attester (attester = deployer by ctor),
   record the address, bake it into lib/config.ts default + DEMO_CAIRN_ADDRESS env.
3. Fund the new deployer (~0.03 tBNB per D15); operator scripts distribute to lenders.
4. Run `npm run demo:bsc` (Task 3): real tx hashes land in contracts/demo-results.json; record
   them in this file (Task 3 log) and run `cd web && npm run replay:build` + commit.
5. Redeploy the web app. Live demo then works end to end for judges; replay is judge insurance.

NOTE (D19): the owner funded the set-2 addresses on 2026-12-17, but set-2 private keys were lost
with the sandbox recycle (contracts/.env absent; only .env.example is in git). Funds on the four
set-2 addresses are stranded testnet money unless the owner kept a copy of the keys outside the
sandbox. Set-3 keys must be persisted by the owner (password manager / Vercel env) the moment
they are generated.

- Redeployed the live preview with the gold ledger build (same site, deployment id
  2133314492382081024, 2026-12-17): **https://cairn-registry-ml3p.zai-ai.site** — all four routes
  200, home serves the new copy, /api/demo/* returns the friendly no_keys message until the
  DEMO_* env vars are set on the host. Site linkage (web/.zcode-site.json equivalent at repo
  root) is now committed so future sandbox recycles keep it.
- Vercel is still the competition target; the exact env vars + 3 commands are above. This sandbox
  holds no Vercel credentials, so the Vercel deploy itself is an owner step.
- ZCode site linkage recorded for future sessions: siteId 2133213921587261440, domainLabel
  cairn-registry-ml3p (file .zcode-site.json is gitignored by convention; recreate it with
  {"siteId":"2133213921587261440","domainLabel":"cairn-registry-ml3p"} and deploy with
  `zcode-site deploy .zcode-site/stage --site 2133213921587261440`).

- Preview redeployed 2026-12-17 (deployment id 2133325982866767872, site 2133213921587261440):
  **https://cairn-registry-ml3p.zai-ai.site** — home + all role routes 200, replay now carries the
  REAL recorded run (tx hashes + BscScan links baked into the bundle, verified in the served JS),
  /api/demo/* still returns the friendly no_keys card (public preview packages cannot hold the
  demo keys by design — set them on Vercel per the keys handoff file). ZCode linkage file
  (.zcode-site.json) recreated after the sandbox recycle.

### Gold ledger UI rebuild v2 (design and privacy pass) — 2026-12-17

Status: DONE and merged with main's Task 3 round-2 run. `tsc --noEmit`, `next lint` and `next build`
are green after the merge (9 routes including the new `/wallet`). All five page routes are clean at
390px and 1280px: 0px horizontal overflow and 0 page errors. Replay now plays the real recorded run
(5 steps, 3 real tx hashes, total 60) at both widths and on the deployed temporary URL.
`/contracts` was not edited by this pass; the merge brought in main's `contracts/demo-results.json`
and `contracts/scripts/fund-lenders.ts` unchanged.

#### What changed

- **Layout and type**: wider 1120px gold-ledger grid; editorial hero with the exact required title
  and one-line explainer; demo panel now has a larger cairn stage on the left and controls on the
  right at desktop, stacked on mobile; privacy table and Limits note sit side by side on desktop.
  Fraunces for headings/stamps, IBM Plex Sans for body, IBM Plex Mono for amounts, addresses, hashes
  and small labels. No gradients, glow, heavy shadows or green.
- **Cairn centerpiece**: redrawn SVG (360x340 viewBox). Three stone-tone base stones, fixed-size
  frosted slots (5 visible; "+N more" after that), four dots and a lock on each accepted stone,
  dashed gold cap line with end ticks, "total pledged: hidden" label that switches to the revealed
  number only in the Auditor tab, and a dashed reject-red stone that slides 84px right in 400ms.
  Stone size never depends on the amount. Label sizes raised for 390px legibility.
- **Demo state and privacy (D26)**: results are stored as `{a, b}` and rendered only in the active
  lender tab; the auditor total is scoped to the Auditor tab; new pledges clear the cached total;
  Start new demo clears results, stones, total and ledger; a Session transactions strip lists every
  register and pledge transaction with its BscScan link. The `accepted` state is visible only in the
  acting lender's paper card, not in transaction labels.
- **Paper cards**: flat `#F4EFE2` stock, 12px radius, 1px ink rules, rotated gold ACCEPTED stamp /
  stamp-red REJECTED stamp (`#B3402C`), ink text, paper-tone BscScan link, no shadow. Used only for
  results (demo, replay, role screens).
- **Copy pass**: removed uppercase styling from every label except the two required stamps, so
  visible UI labels are sentence case; role title reads "Act as Lender"; demo amount bound message
  matches the server; copy rules checked (no em dash or banned taglines in UI strings).
- **Wallet mode (D25)**: top bar is logo, "BSC testnet" pill and one "Use my wallet" button. New
  `/wallet` hub shows both connect paths and three role cards. Not-connected role screens include
  WalletConnect, browser wallet and "Try the live demo"; wrong-network, wrong-role and
  unconfigured states all keep a path back to the demo. Added-chain explorer URL now points to
  `testnet.bscscan.com`.
- **Server**: friendly demo errors reworded (no positional "below" references); session asset id is
  `keccak256(randomBytes(32))`; all wallet keys still stay in server env vars. Client never receives
  another lender's amount or outcome.
- **Replay (D29)**: merged main's real Task 3 round-2 run. `web/lib/replay-data.json` is now
  `recorded: true` with 5 steps and 3 real tx hashes (register, Lender A accepted, Lender B rejected,
  ACL block, auditor total 60). The recorded button plays that run with BscScan links for every tx;
  the old not-ready notice is no longer shown when data exists. Server-side encrypt/decrypt was not
  live-verified in this pass because no `DEMO_*` keys or funded demo wallets exist in this sandbox.
- **Merge**: main's Task 3 round-2 commit updates `web/lib/config.ts` to registry
  `0x7fdf15eb5d3f93d2792b0f71b42ce4bdd012a97f` and wallet set 3, and updates
  `web/lib/replay-data.json` to the real run. `web/.gitignore` now ignores both `.vercel` (CLI
  metadata) and `tsconfig.tsbuildinfo` (main's change). No dependency changes; no version drift.
- `web/app/wallet/page.tsx` and `web/components/WalletHub.tsx` are the only new source files.

#### Verification (what actually ran)

- `cd web && npm run typecheck` -> exit 0; `npm run lint` -> no warnings or errors; `npm run build` ->
  compiled and generated 9 routes (next 15.5.31, eslint 9.39.5 + eslint-config-next 15.5.31).
- Browser at 390px and 1280px: `/`, `/wallet`, `/attester`, `/lender`, `/auditor` all have 0px
  horizontal overflow and 0 page errors; home has 44px minimum button heights, 16px amount input,
  stacked tabs at 390px and three equal tab columns at 1280px; table reflows to a two-column sheet
  on mobile and becomes a real table at desktop.
- Demo flow in the browser with test-time mocked `/api/demo/*` responses (mocks were not shipped):
  start demo -> register tx link; Lender A accepted -> fixed-size frosted stone and ACCEPTED paper
  card; switch to Lender B -> Lender A card hidden; Lender B rejected -> REJECTED card, computed
  animation name `reject-slide`, duration `0.4s`, stone removed after; Auditor decrypt -> 60 shown,
  stack label `total pledged: 60`, then hidden again on switching back to Lender A; session ledger
  has register + both pledges. With `prefers-reduced-motion: reduce` the stone exists for cleanup
  but computed animation name is `none`. Start new demo resets stack, cards, ledger and tab; amount
  `1000001` is refused client-side without a request.
- Real replay run at 390px and 1280px: step 1 asset registered, step 2 ACCEPTED with one stone, step 3
  REJECTED, step 4 access blocked by permissions, step 5 total decrypted with stack label
  `total pledged: 60`; final ledger has the 3 real tx links; "Replay finished" note appears; 0px
  overflow and 0 page errors.
- Real local routes with no keys: `/api/demo/session` returned 503 with the friendly
  "demo wallets are not set up" message; UI offered replay and the real recorded run played.
  WalletConnect without a project ID showed the setup banner and no crash.
- Live wallet flows on BSC testnet were not exercised end to end (no browser wallet session and no
  funded demo keys here). The role screens were checked in the not-connected state.

#### Vercel status

Vercel CLI 69.4.0 is installed on demand but logged out in this sandbox (`vercel whoami` -> Not
authenticated). `npx vercel deploy --temporary --yes` built and deployed the merged app anonymously
from this workspace:

- Temporary URL: **https://spry-peridot-mxp9va0.tmp.now** (verified 200 for `/` and `/wallet`,
  `/icon.svg` 200, `/api/demo/session` 503 with the friendly no-keys JSON).
- The deployed home HTML carries the new registry `0x7fdf15eb...a97f`; the real replay tx hash
  `0x8f59e846...2e592f2f` is present in the served page chunk. The replay was also played in a
  browser on the deployed URL: total 60, 3 BscScan links, 0px overflow, 0 page errors.
- Expires about 43 minutes after the redeploy. The CLI printed a one-time claim link; it is
  deliberately not written into this public repo. Use the claim link from the chat message (or
  redeploy after `npx vercel login`) to keep it. Until then this is a preview, not the production
  project.
- Because this anonymous deploy has no env vars, the live demo answers `no_keys` and WalletConnect
  shows its project-ID setup banner. The production redeploy needs the owner's Vercel login and env
  vars below.

#### Env vars to set on Vercel

No new env var names were added in this pass. Set the full required list (the same names already
in `web/.env.example`):

Public, all environments:

- `NEXT_PUBLIC_CAIRN_ADDRESS=0x7fdf15eb5d3f93d2792b0f71b42ce4bdd012a97f` (optional override; baked default)
- `NEXT_PUBLIC_BSC_RPC=https://bsc-testnet-rpc.publicnode.com`
- `NEXT_PUBLIC_CHAIN_ID=97`
- `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=<project ID from cloud.walletconnect.com>` (needed for phones)

Server-only, mark Sensitive (used only by `/api/demo/*`; never sent to the browser):

- `DEMO_ATTESTER_KEY=<0x private key of wallet set 3 attester 0x2151fCBCA663B4129daCF4aceB380c708796d4f6>`
- `DEMO_LENDER_A_KEY=<0x private key of wallet set 3 lender A 0xD3F97fbe6f5D28e8310Fd6Fe7B00B66Ed927DaA0>`
- `DEMO_LENDER_B_KEY=<0x private key of wallet set 3 lender B 0x6121DEfD704FA4d1F1518653B7b545493Eaff97a>`
- `DEMO_AUDITOR_KEY=<0x private key of wallet set 3 auditor 0x04345c1E68a96083F703c63B57Be82b3Fa3B6EAb>`

Optional server overrides: `DEMO_CAIRN_ADDRESS`, `DEMO_BSC_RPC`.

After login: `cd web && npx vercel link` (existing project) or use `npx vercel --prod` after setting
the vars in Project Settings -> Environment Variables. Then run `cd web && npx vercel --prod`.
The set-3 keys are in the owner's handoff file; copy them into Vercel directly, never into git.

#### Deployed temporary Vercel smoke

- Home and `/wallet` returned 200 with the new copy; favicon returned 200 as `image/svg+xml`.
- `/api/demo/session` returned 503 `no_keys` with the friendly message, as expected without keys.
- Deployed replay played the real run to total 60 with 3 BscScan links and 0 page errors.
