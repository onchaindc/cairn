// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

// Minimal ERC-7984 (confidential fungible token) surface used by the Cairn loan leg.
// We call Zama's deployed mock confidential USDC on BSC testnet through this interface
// instead of compiling the OpenZeppelin confidential contracts package (0.5.3 pins
// fhevm solidity 0.11.1, which would clash with the 0.14.9 stack mandated by the
// current Zama docs).
interface IERC7984 {
    function confidentialBalanceOf(address account) external view returns (euint64);

    function setOperator(address operator, uint48 until) external;

    function isOperator(address holder, address spender) external view returns (bool);

    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64);
}

/// @title Cairn - a confidential collateral registry that stops double-pledging.
/// @author onchaindc
/// @notice An asset owner/attester registers an asset with an ENCRYPTED value cap.
/// Lenders pledge ENCRYPTED amounts. The contract homomorphically checks
/// (totalPledged + amount) <= cap and accepts only the amount that fits:
/// accepted = select(ok, amount, 0). Only the pledging lender can decrypt their
/// decision and their own amounts. The attester and a designated auditor can
/// decrypt the running total and the cap. Lenders never see each other's
/// amounts or identities.
/// @dev Anti-probing: a lender that repeatedly tries amounts could binary-search
/// the remaining room (a reject leaks that amount > remaining). Two mitigations:
/// a small attempt fee in BNB on every pledge, and a hard per-lender per-asset
/// attempt limit. See the repo threat model for the full analysis and the known
/// limitation that the cap is entered by a trusted attester.
contract Cairn is ZamaMultiChainConfig {
    /// @notice Maximum pledge attempts per lender per asset (anti-probing).
    uint64 public constant MAX_ATTEMPTS = 5;

    /// @notice Fee (in wei of BNB) charged for every pledge attempt (anti-probing).
    uint256 public constant ATTEMPT_FEE = 0.001 ether;

    /// @notice The only address allowed to register assets (immutable).
    address public immutable attester;

    /// @notice The only external address that can decrypt running totals (immutable).
    address public immutable auditor;

    struct Asset {
        euint64 cap; // encrypted value cap set by the attester
        euint64 totalPledged; // encrypted running total of accepted pledges
        bool registered;
    }

    struct Ledge {
        euint64 pledged; // cumulative accepted pledges of this lender on this asset
        euint64 lastAccepted; // accepted part of the lender's last attempt
        ebool lastDecision; // (newTotal <= cap) of the lender's last attempt
        uint64 attempts; // attempts consumed by this lender on this asset
    }

    mapping(bytes32 => Asset) private _assets;
    mapping(bytes32 => mapping(address => Ledge)) private _ledges;

    /// @notice Pledge fees accrued, withdrawable by the attester.
    uint256 public accruedFees;

    /// @notice Confidential loan token (e.g. Zama's mock confidential USDC) used by the loan leg.
    address public loanToken;

    event AssetRegistered(bytes32 indexed assetId, address indexed attester, bytes32 capHandle);
    event LoanTokenSet(address indexed token);
    event PledgeAttempted(
        bytes32 indexed assetId,
        address indexed lender,
        bytes32 decisionHandle,
        bytes32 acceptedHandle,
        bytes32 pledgedHandle,
        uint64 attemptsLeft
    );
    event PledgeReleased(bytes32 indexed assetId, address indexed lender, bytes32 totalHandle);
    event FeesWithdrawn(address indexed to, uint256 amount);

    error NotAttester();
    error AssetAlreadyRegistered();
    error AssetNotRegistered();
    error AttemptLimitReached();
    error InsufficientFee();
    error NothingToWithdraw();
    error FeeTransferFailed();
    error NothingToRelease();
    error LoanTokenNotSet();

    modifier onlyAttester() {
        if (msg.sender != attester) revert NotAttester();
        _;
    }

    /// @param auditor_ address allowed to decrypt running totals.
    constructor(address auditor_) {
        attester = msg.sender;
        auditor = auditor_;
    }

    /// @notice Register an asset with an encrypted value cap.
    /// @param assetId arbitrary bytes32 id chosen by the attester (e.g. hash of off-chain docs).
    /// @param encryptedCap client-side encrypted cap bound to this contract and the attester.
    /// @param inputProof ZK input proof produced by the client SDK.
    /// @dev Grants decrypt access on the cap and the (zero-initialized) total to the
    /// attester and the auditor. The contract itself keeps access to both.
    function registerAsset(bytes32 assetId, externalEuint64 encryptedCap, bytes calldata inputProof) external onlyAttester {
        if (_assets[assetId].registered) revert AssetAlreadyRegistered();

        euint64 cap = FHE.fromExternal(encryptedCap, inputProof);
        euint64 zero = FHE.asEuint64(0);

        _assets[assetId] = Asset({cap: cap, totalPledged: zero, registered: true});

        FHE.allowThis(cap);
        FHE.allow(cap, attester);
        FHE.allow(cap, auditor);

        FHE.allowThis(zero);
        FHE.allow(zero, attester);
        FHE.allow(zero, auditor);

        emit AssetRegistered(assetId, msg.sender, euint64.unwrap(cap));
    }

    /// @notice Wire the confidential loan token (e.g. Zama's cUSDCMock on BSC testnet). One shot.
    function setLoanToken(address token) external onlyAttester {
        require(token != address(0), "CAIRN: zero token");
        require(loanToken == address(0), "CAIRN: loan token already set");
        loanToken = token;
        emit LoanTokenSet(token);
    }

    /// @notice Pledge an encrypted amount against an asset (no loan token movement).
    /// @dev accepted = select((total + amount) <= cap AND no euint64 wrap, amount, 0); total and
    /// the lender's cumulative pledge only ever grow by `accepted`, so a rejected
    /// pledge changes nothing. Reverts when the attempt budget is exhausted.
    /// A small BNB fee is charged per attempt (anti-probing); overpayments accrue
    /// to the fee pool (withdrawable by the attester) instead of being locked.
    function pledge(bytes32 assetId, externalEuint64 encryptedAmount, bytes calldata inputProof) external payable {
        if (!_assets[assetId].registered) revert AssetNotRegistered();
        if (msg.value < ATTEMPT_FEE) revert InsufficientFee();
        _doPledge(assetId, encryptedAmount, inputProof, msg.value);
    }

    /// @notice Pledge AND escrow the loan amount in the confidential loan token.
    /// @dev The token move is exactly `accepted = select(ok, amount, 0)` encrypted: a rejected
    /// pledge transfers the encrypted zero - it moves nothing. The lender must have approved this
    /// contract as an operator on their confidential balance beforehand (`IERC7984.setOperator`).
    function pledgeWithLoan(bytes32 assetId, externalEuint64 encryptedAmount, bytes calldata inputProof) external payable {
        if (!_assets[assetId].registered) revert AssetNotRegistered();
        if (msg.value < ATTEMPT_FEE) revert InsufficientFee();
        if (loanToken == address(0)) revert LoanTokenNotSet();
        euint64 accepted = _doPledge(assetId, encryptedAmount, inputProof, msg.value);
        // checks-effects-interactions: all state is final before this external call.
        // The token contract performs FHE ops on the handle we pass in, so it needs ACL on it.
        FHE.allow(accepted, loanToken);
        IERC7984(loanToken).confidentialTransferFrom(msg.sender, address(this), accepted);
    }

    function _doPledge(
        bytes32 assetId,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof,
        uint256 feePaid
    ) internal returns (euint64 accepted) {
        Ledge storage ledge = _ledges[assetId][msg.sender];
        if (ledge.attempts >= MAX_ATTEMPTS) revert AttemptLimitReached();
        ledge.attempts += 1;
        // Audit fix (AUDIT-2): accrue the FULL value sent. Accruing only ATTEMPT_FEE
        // while keeping all of msg.value would permanently lock any overpayment.
        accruedFees += feePaid;

        Asset storage asset = _assets[assetId];
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);

        euint64 newTotal = FHE.add(asset.totalPledged, amount);
        // Audit fix (AUDIT-1, HIGH): FHE.add is modulo 2^64, so a lender could pledge
        // amount ~= 2^64 - total + margin; the wrapped sum would pass the cap check
        // and poison the ledger (release would then wrap the total again).
        // Guard: if the addition wrapped, newTotal < amount. Folding it into the
        // encrypted accept bool leaks nothing and rejects cleanly.
        ebool fitsCap = FHE.le(newTotal, asset.cap);
        ebool noWrap = FHE.ge(newTotal, amount);
        ebool ok = FHE.and(fitsCap, noWrap);
        accepted = FHE.select(ok, amount, FHE.asEuint64(0));

        euint64 updatedTotal = FHE.select(ok, newTotal, asset.totalPledged);
        euint64 updatedPledge = FHE.add(ledge.pledged, accepted);

        asset.totalPledged = updatedTotal;
        ledge.pledged = updatedPledge;
        ledge.lastAccepted = accepted;
        ledge.lastDecision = ok;

        // The contract keeps computing access; attester + auditor can decrypt the total;
        // the lender can decrypt only their own decision, accepted amount and pledge.
        // NOTE: user decryption requires the dapp contract itself to be authorized on
        // every handle the SDK will ask the KMS to sign for.
        FHE.allowThis(updatedTotal);
        FHE.allow(updatedTotal, attester);
        FHE.allow(updatedTotal, auditor);
        FHE.allowThis(updatedPledge);
        FHE.allow(updatedPledge, msg.sender);
        FHE.allowThis(accepted);
        FHE.allow(accepted, msg.sender);
        FHE.allowThis(ok);
        FHE.allow(ok, msg.sender);

        emit PledgeAttempted(
            assetId,
            msg.sender,
            ebool.unwrap(ok),
            euint64.unwrap(accepted),
            euint64.unwrap(updatedPledge),
            MAX_ATTEMPTS - ledge.attempts
        );
    }

    /// @notice Release the caller's full pledged amount, freeing room for others.
    /// @dev The lender's cumulative pledge is subtracted from the running total and
    /// reset to zero. Attempt counters are NOT reset (see threat model). If the loan
    /// leg is wired, the escrowed confidential tokens are transferred back.
    function releasePledge(bytes32 assetId) external {
        if (!_assets[assetId].registered) revert AssetNotRegistered();
        // attempts == 0 <=> this lender has never pledged on this asset, so there
        // is nothing to release. Without the guard the call would be a gas-wasting
        // no-op that still emits PledgeReleased.
        if (_ledges[assetId][msg.sender].attempts == 0) revert NothingToRelease();

        Asset storage asset = _assets[assetId];
        Ledge storage ledge = _ledges[assetId][msg.sender];

        euint64 newTotal = FHE.sub(asset.totalPledged, ledge.pledged);
        euint64 zero = FHE.asEuint64(0);
        euint64 refund = ledge.pledged; // captured before reset; the caller is implicitly its own operator's holder

        asset.totalPledged = newTotal;
        ledge.pledged = zero;
        ledge.lastAccepted = zero;

        FHE.allowThis(newTotal);
        FHE.allow(newTotal, attester);
        FHE.allow(newTotal, auditor);
        FHE.allowThis(zero);
        FHE.allow(zero, msg.sender);

        emit PledgeReleased(assetId, msg.sender, euint64.unwrap(newTotal));

        // Loan leg refund: escrowed tokens flow back to the releasing lender. The contract is
        // the holder, and a holder is implicitly its own operator, so transferFrom works.
        // The token needs ACL on the refund handle to run its encrypted arithmetic.
        if (loanToken != address(0)) {
            FHE.allow(refund, loanToken);
            IERC7984(loanToken).confidentialTransferFrom(address(this), msg.sender, refund);
        }
    }

    // ---------- encrypted-state views (handles only; decryption enforced by ACL) ----------

    function isRegistered(bytes32 assetId) external view returns (bool) {
        return _assets[assetId].registered;
    }

    function getCap(bytes32 assetId) external view returns (euint64) {
        return _assets[assetId].cap;
    }

    function getTotalPledged(bytes32 assetId) external view returns (euint64) {
        return _assets[assetId].totalPledged;
    }

    function getPledged(bytes32 assetId, address lender) external view returns (euint64) {
        return _ledges[assetId][lender].pledged;
    }

    function getLastAccepted(bytes32 assetId, address lender) external view returns (euint64) {
        return _ledges[assetId][lender].lastAccepted;
    }

    function getLastDecision(bytes32 assetId, address lender) external view returns (ebool) {
        return _ledges[assetId][lender].lastDecision;
    }

    function getAttempts(bytes32 assetId, address lender) external view returns (uint64) {
        return _ledges[assetId][lender].attempts;
    }

    function attemptsLeft(bytes32 assetId, address lender) external view returns (uint64) {
        return MAX_ATTEMPTS - _ledges[assetId][lender].attempts;
    }

    // ---------- fees ----------

    /// @notice Withdraw accrued attempt fees to `to`.
    function withdrawFees(address to) external onlyAttester {
        uint256 amount = accruedFees;
        if (amount == 0) revert NothingToWithdraw();
        accruedFees = 0;
        (bool ok, ) = to.call{value: amount}("");
        if (!ok) revert FeeTransferFailed();
        emit FeesWithdrawn(to, amount);
    }
}
