import assert from 'node:assert/strict';
import {before, describe, it} from 'node:test';

import {network} from 'hardhat';
import {getAddress} from 'viem';

const ASSET = ('0x' + 'aa'.repeat(32)) as `0x${string}`;

void describe('Cairn loan leg (confidential USDC escrow)', async function () {
  const connection = await network.create();
  const {fhevm, viem} = connection;
  const [attester, auditor, lenderA, lenderB] = await viem.getWalletClients();
  const publicClient = await viem.getPublicClient();

  let cairn: Awaited<ReturnType<typeof viem.deployContract<'Cairn'>>>;
  let cusdc: Awaited<ReturnType<typeof viem.deployContract<'MockCUSDC'>>>;
  const fee = 1_000_000_000_000_000n;

  before(async function () {
    cusdc = await viem.deployContract('MockCUSDC', [getAddress(auditor.account.address)]);
    cairn = await viem.deployContract('Cairn', [getAddress(auditor.account.address)]);
    await cairn.write.setLoanToken([cusdc.address]);

    const enc = await fhevm.helpers.encryptUint64({
      value: 100n,
      contractAddress: cairn.address,
      userAddress: attester.account.address,
    });
    await cairn.write.registerAsset([ASSET, enc.externalEuint64, enc.inputProof]);
  });

  async function escrowBalanceDecrypt(who: typeof lenderA): Promise<bigint> {
    const handle = (await cusdc.read.confidentialBalanceOf([
      getAddress(who.account.address),
    ])) as `0x${string}`;
    return fhevm.helpers.decryptUint64({
      euint64: handle,
      contractAddress: cusdc.address,
      userAddress: who.account.address,
    });
  }

  async function contractEscrowDecrypt(): Promise<bigint> {
    const handle = (await cusdc.read.confidentialBalanceOf([cairn.address])) as `0x${string}`;
    return fhevm.helpers.decryptUint64({
      euint64: handle,
      contractAddress: cusdc.address,
      userAddress: auditor.account.address,
    });
  }

  async function fundAndApprove(lender: typeof lenderA, amount: bigint): Promise<void> {
    const asLender = await viem.getContractAt('MockCUSDC', cusdc.address, {client: {wallet: lender}});
    await asLender.write.mint([getAddress(lender.account.address), amount] as never);
    await asLender.write.setOperator([cairn.address, Number(2n ** 48n - 1n)] as never);
  }

  async function pledgeWithLoan(assetId: `0x${string}`, amount: bigint, lender: typeof lenderA): Promise<void> {
    const enc = await fhevm.helpers.encryptUint64({
      value: amount,
      contractAddress: cairn.address,
      userAddress: lender.account.address,
    });
    const asLender = await viem.getContractAt('Cairn', cairn.address, {client: {wallet: lender}});
    await asLender.write.pledgeWithLoan([assetId, enc.externalEuint64, enc.inputProof], {value: fee});
  }

  it('escrows the accepted amount when a pledge is accepted', async function () {
    await fundAndApprove(lenderA, 80n);

    await pledgeWithLoan(ASSET, 60n, lenderA);

    assert.equal(await contractEscrowDecrypt(), 60n, 'contract escrow holds the accepted 60');
    assert.equal(await escrowBalanceDecrypt(lenderA), 20n, 'lender A keeps the rest');
  });

  it('moves nothing when a pledge is rejected', async function () {
    await fundAndApprove(lenderB, 100n);

    await pledgeWithLoan(ASSET, 60n, lenderB); // only 40 room left -> rejected

    const decision = await cairn.read.getLastDecision([ASSET, getAddress(lenderB.account.address)]);
    assert.equal(
      await fhevm.helpers.decryptBool({
        ebool: decision as `0x${string}`,
        contractAddress: cairn.address,
        userAddress: lenderB.account.address,
      }),
      false,
    );
    assert.equal(await contractEscrowDecrypt(), 60n, 'escrow unchanged: rejected pledge moved nothing');
    assert.equal(await escrowBalanceDecrypt(lenderB), 100n, 'lender B keeps everything');
  });

  it('refunds the escrowed amount when the lender releases', async function () {
    const asA = await viem.getContractAt('Cairn', cairn.address, {client: {wallet: lenderA}});
    await asA.write.releasePledge([ASSET]);

    assert.equal(await contractEscrowDecrypt(), 0n, 'escrow emptied by the refund');
    assert.equal(await escrowBalanceDecrypt(lenderA), 80n, 'lender A got the 60 back');

    const total = (await cairn.read.getTotalPledged([ASSET])) as `0x${string}`;
    assert.equal(
      await fhevm.helpers.decryptUint64({
        euint64: total,
        contractAddress: cairn.address,
        userAddress: auditor.account.address,
      }),
      0n,
    );
  });

  it('escrows nothing for a zero-amount pledge', async function () {
    await fundAndApprove(lenderA, 50n);
    const before = await escrowBalanceDecrypt(lenderA);
    const attemptsBefore = await cairn.read.getAttempts([ASSET, getAddress(lenderA.account.address)]);

    await pledgeWithLoan(ASSET, 0n, lenderA);

    assert.equal(await contractEscrowDecrypt(), 0n);
    assert.equal(await escrowBalanceDecrypt(lenderA), before, 'zero-amount escrow is a no-op');
    // (uses an attempt, like the plain zero pledge - by design)
    assert.equal(await cairn.read.getAttempts([ASSET, getAddress(lenderA.account.address)]), attemptsBefore + 1n);
  });

  it('reverts pledging with the loan leg before the token is operator-approved', async function () {
    const stranger = (await viem.getWalletClients())[9]; // never approved this contract as operator
    const fresh = ('0x' + 'bb'.repeat(32)) as `0x${string}`;
    const enc = await fhevm.helpers.encryptUint64({
      value: 100n,
      contractAddress: cairn.address,
      userAddress: attester.account.address,
    });
    await cairn.write.registerAsset([fresh, enc.externalEuint64, enc.inputProof]);

    const asStranger = await viem.getContractAt('MockCUSDC', cusdc.address, {client: {wallet: stranger}});
    await asStranger.write.mint([getAddress(stranger.account.address), 500n]);
    assert.equal(await cusdc.read.isOperator([getAddress(stranger.account.address), cairn.address]), false);

    await assert.rejects(pledgeWithLoan(fresh, 100n, stranger), /operator|cUSDC/i);
    // the transaction is atomic: a failing token transfer rolls the whole pledge back
    assert.equal(await cairn.read.getAttempts([fresh, getAddress(stranger.account.address)]), 0n);
    assert.equal(await cairn.read.isRegistered([fresh]), true);
  });

  it('guards setLoanToken', async function () {
    await assert.rejects(
      (async () => {
        const asB = await viem.getContractAt('Cairn', cairn.address, {client: {wallet: lenderB}});
        await asB.write.setLoanToken([cairn.address]);
      })(),
      /NotAttester/i,
    );
    await assert.rejects(cairn.write.setLoanToken([cairn.address]), /already set/i);
  });

  it('reverts pledgeWithLoan when no loan token has been wired', async function () {
    const bareCairn = await viem.deployContract('Cairn', [getAddress(auditor.account.address)]);
    const fresh = ('0x' + 'cc'.repeat(32)) as `0x${string}`;
    const encCap = await fhevm.helpers.encryptUint64({
      value: 10n,
      contractAddress: bareCairn.address,
      userAddress: attester.account.address,
    });
    await bareCairn.write.registerAsset([fresh, encCap.externalEuint64, encCap.inputProof]);

    const encAmt = await fhevm.helpers.encryptUint64({
      value: 5n,
      contractAddress: bareCairn.address,
      userAddress: lenderA.account.address,
    });
    const asLender = await viem.getContractAt('Cairn', bareCairn.address, {client: {wallet: lenderA}});
    await assert.rejects(
      asLender.write.pledgeWithLoan([fresh, encAmt.externalEuint64, encAmt.inputProof], {value: fee}),
      /LoanTokenNotSet/i,
    );
    // nothing leaked into state: no attempt consumed on the bare registry
    assert.equal(await bareCairn.read.getAttempts([fresh, getAddress(lenderA.account.address)]), 0n);
  });
});
