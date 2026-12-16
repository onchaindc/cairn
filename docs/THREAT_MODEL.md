# Cairn — threat model

Scope: the Cairn contract (confidential collateral registry), its client SDK usage, and the demo
deployment on BNB Smart Chain testnet. Companion to the README and PLAN.md.

## Assets to protect

1. **Lender amounts** (per-pledge and cumulative): business-critical secrecy between competing
   lenders. Leakage enables predatory pricing and position-sniping.
2. **Accept/reject decisions**: a rejected pledge leaks that `amount > remaining room`.
3. **Running total / cap**: allowed for attester + auditor by design; must not leak to lenders.
4. **Registry integrity**: the total must be a faithful sum of accepted pledges (no double-count,
   no forged release, no over-cap acceptance).

## Trust assumptions

- **Attester is trusted for the cap value.** The attester registers the encrypted cap; the
  contract cannot verify that the cap reflects the real value of the collateral. This is stated
  openly as the protocol's known limitation. Mitigation path (future work): cap set by an
  appraiser oracle network or dual-signed by asset owner + attester; the encrypted value itself
  could be committed via an attestation, still keeping the number hidden on-chain.
- **Zama infrastructure**: KMS threshold key holders, relayer and the FHEVM coprocessor contracts
  are trusted for confidentiality/decryption (standard FHEVM assumption; the deployment on BSC
  testnet uses the official addresses resolved from `block.chainid` by `ZamaMultiChainConfig`).
- **Attester is NOT trusted for honesty about pledges**: only they can register assets, and they
  cannot decrypt lender amounts or read anything beyond what the auditor can.

## What the contract keeps public (and why)

- Lender addresses and attempt counts: the attempt limit must be enforceable per address; gas
  economics also make address-level analysis possible on any chain. The contract never associates
  a lender with an amount or an outcome.
- Attempt fee (0.001 BNB) and accrued fees: anti-probing metering is intentionally visible as a
  policy.
- Asset ids: chosen by the attester (e.g. hashes of off-chain documents).

## Anti-probing analysis (why a fee + attempt limit)

**Attack.** The decision channel is one bit per pledge: `amount <= remaining room`. A malicious
lender can binary-search the remaining room with ~log2(range) rejections, e.g. for a 2^64 cap
range, ~10-20 careful attempts can pin the remaining room to a narrow interval, and further
probing tracks changes as other lenders pledge. This defeats the "amounts are private" story.

**Mitigations implemented.**

1. **Attempt fee** — 0.001 BNB per `pledge()` call, paid regardless of outcome, accrued to the
   contract and withdrawable only by the attester. Probing becomes a paid service, not a free
   read.
2. **Hard attempt limit** — 5 attempts per lender per asset; the 6th `pledge()` reverts
   (`AttemptLimitReached`). The counter is per (asset, lender) and is NOT reset by
   `releasePledge()`, so freeing room does not buy a fresh probing budget.
3. **Decision only for the caller** — the `ok` bit is ACL-granted exclusively to `msg.sender`;
   events carry opaque handles, never plaintext.

**Residual risk.** A determined attacker with several funded wallets gets 5 attempts per wallet
per asset: at ~5 x 0.001 BNB + gas per wallet, enumerating the remaining room to full precision
is economically irrational for any realistic cap (and identities would have to be Sybil-linked
off-chain, which is out of scope). We consider this proportionate for a registry demo and
document it honestly rather than pretend the channel is perfectly closed. A production design
could raise the fee dynamically with the cap scale or use Zama's future "silent bidding" patterns
(decision delivered to a private channel) if available.

## Other attack surfaces considered

- **Double-pledging (the headline attack)**: a lender's cumulative pledge is encrypted but bound
  to their address; the total grows only by `accepted = select(ok, amount, 0)`. Over-cap pledges
  cannot move the total because the comparison and the arithmetic are the same encrypted circuit.
- **Forged release**: `releasePledge` subtracts exactly the caller's own cumulative pledge and
  resets it; nobody can release another lender's pledge.
- **Handle reuse / copy attacks**: every state update writes a fresh handle and re-issues
  `allowThis` (+ role grants). Handles are only meaningful inside the ACL context of this
  contract.
- **Front-running**: amounts are invisible pre-execution, so there is nothing to frontrun; the
  fee/limit removes the value of order games.
- **Client-side leakage**: the web app encrypts in the browser; private keys never leave the
  wallet. The app surfaces friendly errors only — no raw RPC data or stack traces are shown to
  users.
- **Testnet deployment**: keys are demo-only, funded with trivial tBNB; production use would
  rotate everything (see .env.example for the key roles).

## Out of scope

- Collateral valuation (trusted attester limitation above).
- Legal enforceability of the registry; identity/KYC of lenders.
- L1-level risks (chain reorgs, validator behavior).
