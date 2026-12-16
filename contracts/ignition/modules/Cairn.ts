import {buildModule} from '@nomicfoundation/hardhat-ignition/modules';

/**
 * Cairn deployment module.
 * The auditor address comes from AUDITOR_ADDRESS when set; otherwise it defaults
 * to the deployer (who is also the attester), which is fine for test demos.
 */
export default buildModule('CairnModule', (m) => {
  const auditor = (process.env.AUDITOR_ADDRESS ?? m.getAccount(0)) as `0x${string}`;
  const cairn = m.contract('Cairn', [auditor]);
  return {cairn};
});
