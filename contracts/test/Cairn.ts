import assert from 'node:assert/strict';
import {before, describe, it} from 'node:test';

import {network} from 'hardhat';
import {decodeEventLog, getAddress, zeroHash, type Address} from 'viem';

const ASSET1 = ('0x' + '01'.repeat(32)) as `0x${string}`;
const ASSET2 = ('0x' + '02'.repeat(32)) as `0x${string}`;
const ASSET3 = ('0x' + '03'.repeat(32)) as `0x${string}`;
const ASSET4 = ('0x' + '04'.repeat(32)) as `0x${string}`;
const ASSET5 = ('0x' + '05'.repeat(32)) as `0x${string}`;
const ASSET6 = ('0x' + '06'.repeat(32)) as `0x${string}`;

void describe('Cairn', async function () {
  const connection = await network.create();
  const {fhevm, viem} = connection;
  // deployer == attester; auditor, lenders and an intruder get funded accounts.
  const [attester, auditor, lenderA, lenderB, intruder] = await viem.getWalletClients();
  const publicClient = await viem.getPublicClient();

  let cairn: Awaited<ReturnType<typeof viem.deployContract<'Cairn'>>>;

  before(async function () {
    cairn = await viem.deployContract('Cairn', [getAddress(auditor.account.address)]);
    assert.equal(await cairn.read.attester(), getAddress(attester.account.address));
    assert.equal(await cairn.read.auditor(), getAddress(auditor.account.address));
  });

  /** Register an asset with an encrypted cap as the attester. */
  async function register(assetId: `0x${string}`, capValue: bigint): Promise<void> {
    const enc = await fhevm.helpers.encryptUint64({
      value: capValue,
      contractAddress: cairn.address,
      userAddress: attester.account.address,
    });
    await cairn.write.registerAsset([assetId, enc.externalEuint64, enc.inputProof]);
    assert.equal(await cairn.read.isRegistered([assetId]), true);
  }

  /** Send a pledge from a lender and return its receipt. */
  async function pledge(
    assetId: `0x${string}`,
    amount: bigint,
    lender: (typeof lenderA) | (typeof lenderB),
  ) {
    const enc = await fhevm.helpers.encryptUint64({
      value: amount,
      contractAddress: cairn.address,
      userAddress: lender.account.address,
    });
    const asLender = await viem.getContractAt('Cairn', cairn.address, {
      client: {wallet: lender},
    });
    const fee = await cairn.read.ATTEMPT_FEE();
    return asLender.write.pledge([assetId, enc.externalEuint64, enc.inputProof], {
      value: fee,
    });
  }

  /** Helper: lender decrypts their own last decision / accepted / pledged. */
  function decryptFor(handle: Address | `0x${string}`, who: typeof lenderA, kind: 'uint64' | 'bool') {
    const args = {
      contractAddress: cairn.address,
      userAddress: who.account.address,
    };
    return kind === 'uint64'
      ? fhevm.helpers.decryptUint64({euint64: handle as `0x${string}`, ...args})
      : fhevm.helpers.decryptBool({ebool: handle as `0x${string}`, ...args});
  }

  it('accepts a pledge within the cap and only the pledging lender learns the decision', async function () {
    await register(ASSET1, 100n);

    const tx = await pledge(ASSET1, 60n, lenderA);
    const receipt = await publicClient.waitForTransactionReceipt({hash: tx});

    // The PledgeAttempted event carries the handles for the decision/accepted/pledged.
    const events = receipt.logs
      .map((log) => {
        try {
          return decodeEventLog({abi: cairn.abi, data: log.data, topics: log.topics});
        } catch {
          return null;
        }
      })
      .filter((e) => e !== null && e.eventName === 'PledgeAttempted');
    assert.equal(events.length, 1, 'PledgeAttempted event with handles must be emitted');

    const decision = await cairn.read.getLastDecision([ASSET1, getAddress(lenderA.account.address)]);
    assert.equal(await decryptFor(decision, lenderA, 'bool'), true, 'A sees accept');

    const accepted = await cairn.read.getLastAccepted([ASSET1, getAddress(lenderA.account.address)]);
    assert.equal(await decryptFor(accepted, lenderA, 'uint64'), 60n, 'A sees own accepted amount');

    const pledged = await cairn.read.getPledged([ASSET1, getAddress(lenderA.account.address)]);
    assert.equal(await decryptFor(pledged, lenderA, 'uint64'), 60n);
  });

  it('rejects an over-cap pledge without moving the total, and B never learns A data', async function () {
    // B has not pledged yet: their decision slot is still the zero handle.
    assert.equal(await cairn.read.getLastDecision([ASSET1, getAddress(lenderB.account.address)]), zeroHash);

    await pledge(ASSET1, 60n, lenderB); // only 60 room left after A? no: A took 60 of 100 -> 40 left; 60 must reject

    const bDecision = await cairn.read.getLastDecision([ASSET1, getAddress(lenderB.account.address)]);
    assert.equal(await decryptFor(bDecision, lenderB, 'bool'), false, 'B sees own reject');

    const bAccepted = await cairn.read.getLastAccepted([ASSET1, getAddress(lenderB.account.address)]);
    assert.equal(await decryptFor(bAccepted, lenderB, 'uint64'), 0n, 'nothing accepted for B');

    // B attempts to decrypt A's private handles -> must be refused by the ACL.
    const aPledged = await cairn.read.getPledged([ASSET1, getAddress(lenderA.account.address)]);
    await assert.rejects(decryptFor(aPledged, lenderB, 'uint64'));
    const aAccepted = await cairn.read.getLastAccepted([ASSET1, getAddress(lenderA.account.address)]);
    await assert.rejects(decryptFor(aAccepted, lenderB, 'uint64'));
  });

  it('accepts a pledge that hits the cap exactly and rejects one wei-unit more', async function () {
    await register(ASSET3, 100n);
    await pledge(ASSET3, 60n, lenderA);
    await pledge(ASSET3, 40n, lenderB); // total 100 == cap

    const total = await cairn.read.getTotalPledged([ASSET3]);
    assert.equal(await decryptFor(total, auditor, 'uint64'), 100n, 'boundary pledge accepted');

    const decision = await cairn.read.getLastDecision([ASSET3, getAddress(lenderB.account.address)]);
    assert.equal(await decryptFor(decision, lenderB, 'bool'), true);

    await pledge(ASSET3, 1n, lenderA); // any extra must reject
    const aDecision = await cairn.read.getLastDecision([ASSET3, getAddress(lenderA.account.address)]);
    assert.equal(await decryptFor(aDecision, lenderA, 'bool'), false);
  });

  it('rejects an overflow-wrapped pledge that would fake room under the cap (audit AUDIT-1 regression)', async function () {
    await register(ASSET6, 100n);
    await pledge(ASSET6, 60n, lenderA); // total 60, room 40

    // Without the no-wrap guard: (60 + amount) mod 2^64 = 40 <= cap 100 -> the huge
    // amount would be accepted and poison the ledger. amount = 2^64 - 20 wraps to 40.
    const wrapped = (1n << 64n) - 20n;
    await pledge(ASSET6, wrapped, lenderB);

    const bDecision = await cairn.read.getLastDecision([ASSET6, getAddress(lenderB.account.address)]);
    assert.equal(await decryptFor(bDecision, lenderB, 'bool'), false, 'wrapped pledge must reject');

    const bAccepted = await cairn.read.getLastAccepted([ASSET6, getAddress(lenderB.account.address)]);
    assert.equal(await decryptFor(bAccepted, lenderB, 'uint64'), 0n, 'nothing accepted for the wrap attack');

    const total = await cairn.read.getTotalPledged([ASSET6]);
    assert.equal(await decryptFor(total, auditor, 'uint64'), 60n, 'running total untouched by the wrap attack');
  });

  it('accepts a zero-amount pledge as a no-op that still consumes an attempt', async function () {
    await register(ASSET4, 100n);
    await pledge(ASSET4, 0n, lenderA);

    const decision = await cairn.read.getLastDecision([ASSET4, getAddress(lenderA.account.address)]);
    assert.equal(await decryptFor(decision, lenderA, 'bool'), true);

    const accepted = await cairn.read.getLastAccepted([ASSET4, getAddress(lenderA.account.address)]);
    assert.equal(await decryptFor(accepted, lenderA, 'uint64'), 0n);

    const total = await cairn.read.getTotalPledged([ASSET4]);
    assert.equal(await decryptFor(total, auditor, 'uint64'), 0n);

    assert.equal(await cairn.read.getAttempts([ASSET4, getAddress(lenderA.account.address)]), 1n);
  });

  it('releasePledge frees room for other lenders', async function () {
    await register(ASSET2, 100n);
    await pledge(ASSET2, 60n, lenderA);
    await pledge(ASSET2, 80n, lenderB); // rejected (40 free)

    const bBefore = await cairn.read.getLastDecision([ASSET2, getAddress(lenderB.account.address)]);
    assert.equal(await decryptFor(bBefore, lenderB, 'bool'), false);

    // A releases; B retries with the same 80 and now fits.
    const asA = await viem.getContractAt('Cairn', cairn.address, {client: {wallet: lenderA}});
    await asA.write.releasePledge([ASSET2]);

    const totalAfterRelease = await cairn.read.getTotalPledged([ASSET2]);
    assert.equal(await decryptFor(totalAfterRelease, auditor, 'uint64'), 0n, 'total back to zero');
    const aPledged = await cairn.read.getPledged([ASSET2, getAddress(lenderA.account.address)]);
    assert.equal(await decryptFor(aPledged, lenderA, 'uint64'), 0n);

    await pledge(ASSET2, 80n, lenderB);
    const bAfter = await cairn.read.getLastDecision([ASSET2, getAddress(lenderB.account.address)]);
    assert.equal(await decryptFor(bAfter, lenderB, 'bool'), true);
    const total = await cairn.read.getTotalPledged([ASSET2]);
    assert.equal(await decryptFor(total, auditor, 'uint64'), 80n);
  });

  it('reverts releasePledge for a lender that never pledged on the asset', async function () {
    // The intruder wallet has consumed zero attempts everywhere: there is nothing
    // to release, so the call must revert instead of emitting a fake release event.
    const asIntruder = await viem.getContractAt('Cairn', cairn.address, {client: {wallet: intruder}});
    await assert.rejects(asIntruder.write.releasePledge([ASSET2]), /NothingToRelease/i);
    // sanity: the released total above (80) is unchanged
    const total = await cairn.read.getTotalPledged([ASSET2]);
    assert.equal(await decryptFor(total, auditor, 'uint64'), 80n);
  });

  it('the auditor can decrypt the running total; other lenders cannot', async function () {
    // ASSET1 state: A pledged 60 (accepted), B rejected. Total is 60.
    const total = await cairn.read.getTotalPledged([ASSET1]);
    assert.equal(await decryptFor(total, auditor, 'uint64'), 60n, 'auditor decrypts total');

    await assert.rejects(decryptFor(total, lenderB, 'uint64'), /./, 'a lender cannot read the total');
    await assert.rejects(decryptFor(total, intruder, 'uint64'), /./, 'random account cannot read the total');
  });

  it('reverts registerAsset when called by anyone but the attester', async function () {
    const enc = await fhevm.helpers.encryptUint64({
      value: 10n,
      contractAddress: cairn.address,
      userAddress: intruder.account.address,
    });
    const asIntruder = await viem.getContractAt('Cairn', cairn.address, {
      client: {wallet: intruder},
    });
    await assert.rejects(
      asIntruder.write.registerAsset([ASSET5, enc.externalEuint64, enc.inputProof]),
      /NotAttester|attester/i,
    );
    // The asset was not silently registered.
    assert.equal(await cairn.read.isRegistered([ASSET5]), false);
  });

  it('enforces the per-lender per-asset attempt limit and charges the fee', async function () {
    await register(ASSET5, 1000n);

    const fee = await cairn.read.ATTEMPT_FEE();
    const feesBefore = await cairn.read.accruedFees();
    const maxAttempts = Number(await cairn.read.MAX_ATTEMPTS());
    for (let i = 0; i < maxAttempts; i++) {
      await pledge(ASSET5, 1n, lenderA);
    }
    assert.equal(
      await cairn.read.attemptsLeft([ASSET5, getAddress(lenderA.account.address)]),
      0n,
      'attempt budget exhausted',
    );

    await assert.rejects(pledge(ASSET5, 1n, lenderA), /AttemptLimitReached|attempts/i);

    // Another lender still has their own budget on the same asset.
    assert.equal(
      await cairn.read.attemptsLeft([ASSET5, getAddress(lenderB.account.address)]),
      BigInt(maxAttempts),
    );

    // Fees accrued to the contract and are withdrawable by the attester only.
    // accruedFees is contract-wide: earlier tests already sent some pledges.
    assert.equal(
      await cairn.read.accruedFees(),
      feesBefore + fee * BigInt(maxAttempts),
      'one fee per attempt accrued',
    );
    const asIntruder = await viem.getContractAt('Cairn', cairn.address, {
      client: {wallet: intruder},
    });
    await assert.rejects(asIntruder.write.withdrawFees([getAddress(intruder.account.address)]), /NotAttester/i);
    await cairn.write.withdrawFees([getAddress(attester.account.address)]);
    assert.equal(await cairn.read.accruedFees(), 0n, 'attester drained the fees');
  });
  it('reverts pledging against an unregistered asset', async function () {
    const unknown = ('0x' + 'ff'.repeat(32)) as `0x${string}`;
    await assert.rejects(pledge(unknown, 1n, lenderA), /AssetNotRegistered|registered/i);
  });
});
