# Cairn — a confidential collateral registry that stops double-pledging

The Tricolor / First Brands failure was allegedly simple: the same collateral, pledged to several
lenders. A shared registry that every lender checks **at the moment of pledge** would stop it. The
obstacle is business, not technical: competing lenders will not publish their loan sizes to each
other.

Cairn solves this with fully homomorphic encryption (Zama Protocol on BNB Smart Chain testnet):

- an asset's **value cap** is encrypted,
- each lender's **pledge amount** is encrypted,
- the **running total** pledged against the asset stays encrypted,
- the contract accepts a pledge only if `(total + amount) <= cap`, computed **on encrypted values**,
- and **only the pledging lender** learns accept or reject — never another lender's amount or identity.

The demo story: an asset is capped at 100. Lender A pledges 60 → accepted. Lender B pledges 60 →
rejected. B learns nothing about A.

Built for the Zama Developer Program Season 6 / BNB Privacy Hackathon (HackQuest).

## Live demo

- Web app: https://cairn-registry-ml3p.zai-ai.site (BSC testnet; role screens show a notice until
  the contract address env is set — see Run instructions)
- Network: BNB Smart Chain testnet (chain 97)
- `PLAN.md` in the repo root is the engineering source of truth: roadmap, decisions, exact
  versions, deployed addresses and tx hashes (recorded as tasks land).

## What is encrypted and who can decrypt

| Value | Encrypted on-chain? | Who can decrypt |
| --- | --- | --- |
| Asset value cap | Yes (`euint64`) | Attester, auditor (contract keeps compute access) |
| Each lender's pledge amount | Yes (`euint64`) | Only that lender |
| Accepted part of a pledge (`select(ok, amount, 0)`) | Yes (`euint64`) | Only that lender |
| Accept/reject decision (`le(newTotal, cap)`) | Yes (`ebool`) | Only that lender |
| Running total pledged | Yes (`euint64`) | Attester, auditor |
| Lender identity + number of attempts | No (public) | Everyone — needed for the attempt limit |
| Attempt fee (0.001 BNB) | No (public) | Everyone — anti-probing meter |

Note the asymmetry that makes the use case work: every party gets exactly what it needs and
nothing more. A lender must know **its own** accept/reject to price risk; the auditor must know
**the aggregate** to supervise; nobody needs (or gets) the cross-lender view.

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Lender browser (keys never leave)"]
        E["FHE encrypt amount<br/>(Zama SDK, client-side)"]
        D["Decrypt own decision<br/>(KMS re-encryption + EIP-712 permit)"]
    end
    subgraph BrowserA["Attester browser"]
        E2["FHE encrypt cap"]
    end
    subgraph BrowserB["Auditor browser"]
        D2["Decrypt running total"]
    end
    subgraph BSC["BSC testnet (chain 97)"]
        C["Cairn contract<br/>registerAsset / pledge / releasePledge<br/>total += select(ok, amount, 0)"]
        FHE["FHEVM stack<br/>ACL · FHEVMExecutor · KMSVerifier · InputVerifier"]
    end
    R["Zama Relayer<br/>(testnet)"]
    K["KMS<br/>(threshold key shares)"]

    E2 --> C
    E --> C
    C --> FHE
    D --> R --> K
    D2 --> R
    C -. handles in events .-> E
    C -. handles .-> D
```

1. **Attester** encrypts the asset's value cap in the browser, `registerAsset` stores it. The
   contract grants itself + attester + auditor decrypt rights on the cap and the total.
2. **Lender** encrypts the amount client-side, sends `pledge` with the attempt fee (0.001 BNB).
   The contract computes `ok = le(total + amount, cap)` and `accepted = select(ok, amount, 0)`
   homomorphically; the total and the lender's cumulative pledge only ever grow by `accepted`, so
   a rejected pledge moves nothing. Only the lender gets decrypt rights on `ok` and their amounts.
   A `PledgeAttempted` event carries the handles (opaque bytes32 — they reveal nothing).
3. **Lender** decrypts their own decision through the Zama relayer + KMS (threshold re-encryption
   to a key only they hold; authorized by an EIP-712 signature).
4. **Auditor** decrypts the running total the same way. They never see individual lenders.
5. **Anti-probing**: every attempt costs the fee and every lender has at most 5 attempts per asset
   (`revert` beyond). See [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md).

## Repository layout

```
contracts/          Hardhat 3 project (viem, node:test, Ignition)
  contracts/Cairn.sol         the registry
  contracts/FHECounter.sol    template hello-world (Task 1 proof)
  test/Cairn.ts               9 required scenarios, all green on the FHEVM mock
  scripts/demo-scenario.ts    the A-60 / B-60 scripted demo for BSC testnet
  ignition/                   deployment modules
web/                Next.js 15 + TypeScript + Tailwind (dark, mobile friendly)
  app/attester  app/lender  app/auditor  app/page.tsx
PLAN.md              roadmap + task log + versions + addresses (source of truth)
```

## Run instructions

Prereqs: Node >= 22.23.4, npm >= 10. Windows works (all commands are npm scripts).

### 1. Contracts — local mock (no funds needed)

```bash
cd contracts
npm install
npm test          # 12 tests: 9 Cairn scenarios + template hello-world, on the FHEVM mock
```

### 2. Contracts — BSC testnet

```bash
cd contracts
cp .env.example .env        # then fill in the 4 funded testnet keys (or npm run gen:wallet)
npm run balance             # shows the 4 demo wallets and balances
npm run deploy:bsc          # template example contract (Task 1)
npm run deploy:cairn:bsc    # Cairn (auditor = AUDITOR_ADDRESS from .env)
npm run demo:bsc            # the scripted demo story, prints every tx hash
```

Testnet tBNB: official faucet https://www.bnbchain.org/en/testnet-faucet (0.3+ per wallet).

### 3. Web app

```bash
cd web
npm install
cp .env.example .env.local  # set NEXT_PUBLIC_CAIRN_ADDRESS to the deployed Cairn address
npm run dev                 # http://localhost:3000
npm run build               # production build
```

Connect an injected wallet (MetaMask / Binance Wallet); the app switches you to BSC testnet.

## Tech stack (exact versions in PLAN.md)

- `@fhevm/solidity` 0.14.9 — on-chain FHE library; contracts inherit `ZamaMultiChainConfig`
  (BSC testnet 97 addresses resolved from `block.chainid`; no hardcoded addresses)
- `@zama-fhe/sdk` 3.9.2 — browser/node SDK (the deprecated `@zama-fhe/relayer-sdk` is NOT used)
- `hardhat` 3.25 + `@fhevm/hardhat-plugin-v3` 0.14.1 — mock FHEVM stack for tests
- Next.js 15, Tailwind v4, viem 2.55

## Known limitation (stated openly)

The value cap is entered by a **trusted attester**. Cairn makes pledging honest and private; it
cannot, by itself, prove that the cap reflects the true value of the collateral. A production
design would add a second attestation source (oracle / appraiser network) — recorded in the
threat model as future work.

## License

BSD-3-Clause-Clear (inherited from the Zama template).
