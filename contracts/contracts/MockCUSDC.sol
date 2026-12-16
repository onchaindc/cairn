// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @notice TEST FIXTURE ONLY - stand-in for Zama's mock confidential USDC (cUSDCMock) on BSC
/// testnet, implementing the same minimal ERC-7984 surface Cairn's loan leg calls
/// (confidentialBalanceOf / setOperator / isOperator / confidentialTransferFrom).
/// Product deployments use Zama's deployed token, never this file.
contract MockCUSDC is ZamaMultiChainConfig {
    string public name = "Mock cUSDC";
    string public symbol = "cUSDCm";
    uint8 public decimals = 6;

    // fixture-only: an account that may decrypt every balance (test assertions)
    address private immutable _auditor;

    constructor(address auditor) {
        _auditor = auditor;
    }

    mapping(address => euint64) private _balances;
    mapping(address => mapping(address => uint48)) private _operatorUntil;

    function confidentialBalanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    function setOperator(address operator, uint48 until) external {
        _operatorUntil[msg.sender][operator] = until;
    }

    function isOperator(address holder, address spender) public view returns (bool) {
        return holder == spender || block.timestamp <= _operatorUntil[holder][spender];
    }

    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64) {
        require(isOperator(from, msg.sender), "cUSDC: not operator");
        euint64 newFrom = FHE.sub(_balances[from], amount);
        euint64 newTo = FHE.add(_balances[to], amount);
        _balances[from] = newFrom;
        _balances[to] = newTo;
        FHE.allowThis(newFrom);
        FHE.allow(newFrom, from);
        FHE.allow(newFrom, _auditor);
        FHE.allowThis(newTo);
        FHE.allow(newTo, to);
        FHE.allow(newTo, _auditor);
        return amount;
    }

    /// @dev fixture-only mint so tests can fund lenders.
    function mint(address to, uint64 value) external {
        euint64 amount = FHE.asEuint64(value);
        euint64 newBalance = FHE.add(_balances[to], amount);
        _balances[to] = newBalance;
        FHE.allowThis(newBalance);
        FHE.allow(newBalance, to);
        FHE.allow(newBalance, _auditor);
    }
}
