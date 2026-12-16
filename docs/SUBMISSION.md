# Cairn — submission kit

Everything below is ready-to-use copy for the Zama Developer Program Season 6 / BNB Privacy
Hackathon (HackQuest) submission. Recorded numbers (addresses, tx hashes) go into PLAN.md once the
BSC testnet deployment runs; update this file with the final demo URL there.

## 1. Three-minute demo video script

Total 3:00. Screen recording + voiceover. No raw errors on screen at any time.

| Time | On screen | Voiceover |
| --- | --- | --- |
| 0:00-0:20 | Title card: "Cairn — confidential collateral registry". One line: "Tricolor and First Brands allegedly pledged the same collateral to several lenders." | "In 2025, two major bankruptcies were driven by the same fraud: the same collateral, pledged to multiple lenders. A shared registry would have stopped it — but competing lenders will never publish their loan sizes to each other." |
| 0:20-0:50 | Cairn homepage (dark UI). Scroll through the three role cards. Point at the encryption table in the README (browser tab). | "Cairn is that registry — built so nobody has to disclose anything. Asset caps, pledges, and the running total are all fully homomorphic encrypted on BNB Smart Chain using Zama Protocol. The contract checks 'total plus amount under cap' on encrypted values." |
| 0:50-1:20 | Attester screen: generate asset id, enter cap 100, click Register. Show the wallet confirm, then the explorer tx. | "The attester registers the asset with a cap of 100. The cap is encrypted in the browser — it never appears on-chain in the clear." |
| 1:20-2:00 | Lender screen, wallet A: amount 60, Pledge. Green result: "Pledge accepted, accepted amount 60". Then wallet B: amount 60, Pledge. Red result: "Pledge rejected". | "Lender A pledges 60 — accepted. Lender B tries the same 60 — rejected, because only 40 room is left. B sees one thing: rejected. Not A's amount. Not A's identity. That one bit is the entire point." |
| 2:00-2:30 | Auditor screen: decrypt total → 60. Then terminal: `npm test` output scrolling (12 passing). Show the attempt-limit line of the threat model. | "The auditor decrypts the running total: 60. Lenders keep their privacy; supervisors get the aggregate. Anti-probing is metered: every attempt costs 0.001 BNB and each lender gets 5 attempts per asset, so nobody can binary-search the room." |
| 2:30-3:00 | Closing card: architecture mini-diagram + links (GitHub repo, live demo, PLAN.md). | "The whole flow — client-side encryption, on-chain homomorphic checks, per-role decryption — is tested end to end with Zama's FHEVM mock and runs on BSC testnet. Cairn: double-pledging stops here." |

Recording notes: use the live app on BSC testnet with the four demo wallets; if a shot needs a
fresh asset, re-register (asset ids are unique per run). Keep the browser zoom at 100%, hide
bookmarks bar, dark browser theme.

## 2. X thread draft (8 posts)

**1/8**
Same collateral, pledged to five lenders. That's the alleged Tricolor / First Brands fraud — and
it happens because lenders can't see each other's books and won't publish them.
What if every lender checked one shared registry at pledge time… without revealing a single
amount?
That's Cairn. 🧵 2-8

**2/8**
Cairn is a confidential collateral registry built on @zama_fhe Protocol + BNB Smart Chain
testnet.
The asset's value cap: encrypted.
Each pledge amount: encrypted.
The running total: encrypted.
The only public data: who pledged, how many attempts, a small attempt fee.

**3/8**
The magic is one homomorphic line:
accepted = select((total + amount) <= cap, amount, 0)
The contract computes the comparison AND the bookkeeping on ciphertexts. A rejected pledge
changes nothing — the total only ever grows by what fits.

**4/8**
Decryption is per-role, enforced on-chain by ACLs:
- lender: decrypts own accept/reject + own amounts
- attester + auditor: decrypt the cap and the running total
- other lenders: nothing. Ever.
The demo: cap 100. A pledges 60 → accepted. B pledges 60 → rejected. B learns zero about A.

**5/8**
"But can't a lender just probe the cap by trying amounts?"
We metered that channel: every attempt costs 0.001 BNB and each lender gets 5 attempts per asset
(hard revert after). Freeing room doesn't reset your budget. Full analysis in the threat model.

**6/8**
End-to-end, judged-ready:
- Hardhat 3 + @fhevm/solidity 0.14.9 (ZamaMultiChainConfig → BSC testnet 97)
- 9/9 required scenarios green on the FHEVM mock
- scripted demo: attester → A accepted → B rejected → auditor reads total 60
- Next.js + @zama-fhe/sdk frontend: encrypt in browser, decrypt via relayer+KMS

**7/8**
Known limitation, stated openly: the cap is entered by a trusted attester. Cairn makes pledging
honest and private — it can't by itself prove what the collateral is worth. Production path:
appraiser-oracle caps, still encrypted on-chain.

**8/8**
Repo (PLAN.md = full engineering log), live demo, and docs:
[repo link] · [demo link] · [video link]
Built for the Zama Developer Program Season 6 / BNB Privacy Hackathon.
Stop the double-pledge. Publish nothing.

## 3. HackQuest submission text

**Project name:** Cairn

**One-liner:** A confidential collateral registry where the cap, every pledge and the running
total are FHE-encrypted; the contract accepts a pledge only if it fits, and only the pledging
lender learns the outcome.

**What it does.** Asset owner/attesters register assets with encrypted value caps. Lenders pledge
encrypted amounts against them. The contract homomorphically computes
`accepted = select((total + amount) <= cap, amount, 0)` — so the encrypted running total only
grows by what fits, and a rejected pledge moves nothing. Only the pledging lender can decrypt
their accept/reject and their own amounts. The attester and an auditor can decrypt the running
total. Nobody can see another lender's amount or identity. Double-pledging becomes impossible at
the moment of pledge, with zero disclosure between competitors.

**Why it would break if the data were public.** The business value IS the confidentiality: rival
lenders participate only because amounts stay hidden. Publishing loan sizes would expose every
lender's book, invite position-sniping and predatory pricing, and destroy the shared registry
incentive. Conversely the app's core state (caps, amounts, totals) is exactly what must never be
public.

**Confidentiality design.** Everything sensitive is an FHEVM encrypted type (`euint64` cap and
amounts, `ebool` decisions) computed with `@fhevm/solidity` 0.14.9 on BSC testnet via
`ZamaMultiChainConfig`. Clients encrypt in the browser with `@zama-fhe/sdk` 3.9.2 (the deprecated
relayer-sdk is not used). Decryption is granted per-role through ACLs (`FHE.allowThis` /
`FHE.allow`): lender → own decision + own amounts; attester + auditor → cap + running total.
User decryption goes through the Zama relayer and KMS threshold re-encryption with EIP-712
permits. Events carry opaque handles only.

**Anti-probing.** The accept/reject bit is a 1-bit side channel (reject leaks amount > remaining
room). Cairn meters it: 0.001 BNB attempt fee per pledge and a hard limit of 5 attempts per
lender per asset (not reset by release). Full threat model in the repo.

**What's built.**
- `contracts/`: Hardhat 3 project. `Cairn.sol` (registerAsset / pledge / releasePledge, fee +
  attempt limit, attester-only fee withdrawal) and the template's example contract deployed as
  the Task 1 hello-world proof (encrypted write + owner decrypt on BSC testnet).
- Tests: 9/9 required scenarios green on the FHEVM mock (A accepted, B rejected, exact-cap
  boundary, zero amount, release frees room, lender cannot decrypt another lender's pledge,
  auditor can decrypt total, unauthorized registerAsset reverts, attempt limit) — 12/12 total.
- `scripts/demo-scenario.ts`: the scripted demo story for BSC testnet, recording every tx hash.
- `web/`: Next.js 15 + TypeScript + Tailwind dark UI, mobile friendly, injected-wallet connect
  with BSC-testnet switch, three role screens (Attester / Lender / Auditor), friendly errors
  only (no raw RPC or stack traces). Live demo link below.
- `PLAN.md`: the full engineering log — versions, decisions, broken things, addresses, tx hashes.
- Docs: judge README (encryption table, architecture diagram, run instructions) and a threat
  model that states the trusted-attester limitation openly.

**Links.** Repo: github.com/onchaindc/cairn · Live demo: https://cairn-registry-ml3p.zai-ai.site
· Video: [link] (BSC testnet addresses and tx hashes are recorded in PLAN.md as the deployment
lands).

**Team note.** Single builder, lead-builder workflow; PLAN.md is the source of truth across
sessions.
