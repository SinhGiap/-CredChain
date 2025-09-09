// SPDX-License-Identifier: MIT
pragma solidity ^0.8.18;

interface IERC721 {
    function balanceOf(address owner) external view returns (uint256 balance);
    function ownerOf(uint256 tokenId) external view returns (address owner);
    function safeTransferFrom(address from, address to, uint256 tokenId, bytes calldata data) external;
    function safeTransferFrom(address from, address to, uint256 tokenId) external;
    function transferFrom(address from, address to, uint256 tokenId) external;
    function approve(address to, uint256 tokenId) external;
    function setApprovalForAll(address operator, bool approved) external;
    function getApproved(uint256 tokenId) external view returns (address operator);
    function isApprovedForAll(address owner, address operator) external view returns (bool);
}

interface IERC721Receiver {
    function onERC721Received(address operator, address from, uint256 tokenId, bytes calldata data) external returns (bytes4);
}

interface IERC165 {
    function supportsInterface(bytes4 interfaceId) external view returns (bool);
}

abstract contract Context {
    function _msgSender() internal view virtual returns (address) {
        return msg.sender;
    }
    function _msgData() internal view virtual returns (bytes calldata) {
        return msg.data;
    }
}

abstract contract Ownable is Context {
    address private _owner;
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    
    constructor() {
        _transferOwnership(_msgSender());
    }
    
    modifier onlyOwner() {
        _checkOwner();
        _;
    }
    
    function owner() public view virtual returns (address) {
        return _owner;
    }
    
    function _checkOwner() internal view virtual {
        require(owner() == _msgSender(), "Ownable: caller is not the owner");
    }
    
    function renounceOwnership() public virtual onlyOwner {
        _transferOwnership(address(0));
    }
    
    function transferOwnership(address newOwner) public virtual onlyOwner {
        require(newOwner != address(0), "Ownable: new owner is the zero address");
        _transferOwnership(newOwner);
    }
    
    function _transferOwnership(address newOwner) internal virtual {
        address oldOwner = _owner;
        _owner = newOwner;
        emit OwnershipTransferred(oldOwner, newOwner);
    }
}

abstract contract ReentrancyGuard {
    uint256 private constant _NOT_ENTERED = 1;
    uint256 private constant _ENTERED = 2;
    uint256 private _status;
    
    constructor() {
        _status = _NOT_ENTERED;
    }
    
    modifier nonReentrant() {
        require(_status != _ENTERED, "ReentrancyGuard: reentrant call");
        _status = _ENTERED;
        _;
        _status = _NOT_ENTERED;
    }
}

contract ERC721 is Context, IERC165, IERC721 {
    using Strings for uint256;
    
    string private _name;
    string private _symbol;
    mapping(uint256 => address) private _owners;
    mapping(address => uint256) private _balances;
    mapping(uint256 => address) private _tokenApprovals;
    mapping(address => mapping(address => bool)) private _operatorApprovals;
    
    constructor(string memory name_, string memory symbol_) {
        _name = name_;
        _symbol = symbol_;
    }
    
    function supportsInterface(bytes4 interfaceId) public view virtual override returns (bool) {
        return
            interfaceId == type(IERC721).interfaceId ||
            interfaceId == type(IERC165).interfaceId;
    }
    
    function balanceOf(address owner) public view virtual override returns (uint256) {
        require(owner != address(0), "ERC721: address zero is not a valid owner");
        return _balances[owner];
    }
    
    function ownerOf(uint256 tokenId) public view virtual override returns (address) {
        return _requireMinted(tokenId);
    }
    
    function name() public view virtual returns (string memory) {
        return _name;
    }
    
    function symbol() public view virtual returns (string memory) {
        return _symbol;
    }
    
    function approve(address to, uint256 tokenId) public virtual override {
        address owner = ERC721.ownerOf(tokenId);
        require(to != owner, "ERC721: approval to current owner");
        require(
            _msgSender() == owner || isApprovedForAll(owner, _msgSender()),
            "ERC721: approve caller is not token owner or approved for all"
        );
        _approve(to, tokenId);
    }
    
    function getApproved(uint256 tokenId) public view virtual override returns (address) {
        _requireMinted(tokenId);
        return _tokenApprovals[tokenId];
    }
    
    function setApprovalForAll(address operator, bool approved) public virtual override {
        _setApprovalForAll(_msgSender(), operator, approved);
    }
    
    function isApprovedForAll(address owner, address operator) public view virtual override returns (bool) {
        return _operatorApprovals[owner][operator];
    }
    
    function transferFrom(address from, address to, uint256 tokenId) public virtual override {
        require(_isApprovedOrOwner(_msgSender(), tokenId), "ERC721: caller is not token owner or approved");
        _transfer(from, to, tokenId);
    }
    
    function safeTransferFrom(address from, address to, uint256 tokenId) public virtual override {
        safeTransferFrom(from, to, tokenId, "");
    }
    
    function safeTransferFrom(address from, address to, uint256 tokenId, bytes memory data) public virtual override {
        require(_isApprovedOrOwner(_msgSender(), tokenId), "ERC721: caller is not token owner or approved");
        _safeTransfer(from, to, tokenId, data);
    }
    
    function _safeTransfer(address from, address to, uint256 tokenId, bytes memory data) internal virtual {
        _transfer(from, to, tokenId);
        require(_checkOnERC721Received(from, to, tokenId, data), "ERC721: transfer to non ERC721Receiver implementer");
    }
    
    function _ownerOf(uint256 tokenId) internal view virtual returns (address) {
        return _owners[tokenId];
    }
    
    function _exists(uint256 tokenId) internal view virtual returns (bool) {
        return _ownerOf(tokenId) != address(0);
    }
    
    function _isApprovedOrOwner(address spender, uint256 tokenId) internal view virtual returns (bool) {
        address owner = ERC721.ownerOf(tokenId);
        return (spender == owner || isApprovedForAll(owner, spender) || getApproved(tokenId) == spender);
    }
    
    function _mint(address to, uint256 tokenId) internal virtual {
        require(to != address(0), "ERC721: mint to the zero address");
        require(!_exists(tokenId), "ERC721: token already minted");
        
        _beforeTokenTransfer(address(0), to, tokenId, 1);
        
        unchecked {
            _balances[to] += 1;
        }
        
        _owners[tokenId] = to;
        
        emit Transfer(address(0), to, tokenId);
        
        _afterTokenTransfer(address(0), to, tokenId, 1);
    }
    
    function _transfer(address from, address to, uint256 tokenId) internal virtual {
        require(ERC721.ownerOf(tokenId) == from, "ERC721: transfer from incorrect owner");
        require(to != address(0), "ERC721: transfer to the zero address");
        
        _beforeTokenTransfer(from, to, tokenId, 1);
        
        delete _tokenApprovals[tokenId];
        
        unchecked {
            _balances[from] -= 1;
            _balances[to] += 1;
        }
        _owners[tokenId] = to;
        
        emit Transfer(from, to, tokenId);
        
        _afterTokenTransfer(from, to, tokenId, 1);
    }
    
    function _approve(address to, uint256 tokenId) internal virtual {
        _tokenApprovals[tokenId] = to;
        emit Approval(ERC721.ownerOf(tokenId), to, tokenId);
    }
    
    function _setApprovalForAll(address owner, address operator, bool approved) internal virtual {
        require(owner != operator, "ERC721: approve to caller");
        _operatorApprovals[owner][operator] = approved;
        emit ApprovalForAll(owner, operator, approved);
    }
    
    function _requireMinted(uint256 tokenId) internal view virtual returns (address) {
        address owner = _ownerOf(tokenId);
        require(owner != address(0), "ERC721: invalid token ID");
        return owner;
    }
    
    function _checkOnERC721Received(address from, address to, uint256 tokenId, bytes memory data) private returns (bool) {
        if (to.code.length > 0) {
            try IERC721Receiver(to).onERC721Received(_msgSender(), from, tokenId, data) returns (bytes4 retval) {
                return retval == IERC721Receiver.onERC721Received.selector;
            } catch (bytes memory reason) {
                if (reason.length == 0) {
                    revert("ERC721: transfer to non ERC721Receiver implementer");
                } else {
                    assembly {
                        revert(add(32, reason), mload(reason))
                    }
                }
            }
        } else {
            return true;
        }
    }
    
    function _beforeTokenTransfer(address from, address to, uint256 firstTokenId, uint256 batchSize) internal virtual {}
    function _afterTokenTransfer(address from, address to, uint256 firstTokenId, uint256 batchSize) internal virtual {}
    
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
}

library Strings {
    bytes16 private constant _SYMBOLS = "0123456789abcdef";
    uint8 private constant _ADDRESS_LENGTH = 20;
    
    function toString(uint256 value) internal pure returns (string memory) {
        unchecked {
            uint256 length = log10(value) + 1;
            string memory buffer = new string(length);
            uint256 ptr;
            assembly {
                ptr := add(buffer, add(32, length))
            }
            while (true) {
                ptr--;
                assembly {
                    mstore8(ptr, byte(mod(value, 10), _SYMBOLS))
                }
                value /= 10;
                if (value == 0) break;
            }
            return buffer;
        }
    }
    
    function log10(uint256 value) internal pure returns (uint256) {
        uint256 result = 0;
        unchecked {
            if (value >= 10**64) { value /= 10**64; result += 64; }
            if (value >= 10**32) { value /= 10**32; result += 32; }
            if (value >= 10**16) { value /= 10**16; result += 16; }
            if (value >= 10**8) { value /= 10**8; result += 8; }
            if (value >= 10**4) { value /= 10**4; result += 4; }
            if (value >= 10**2) { value /= 10**2; result += 2; }
            if (value >= 10**1) { result += 1; }
        }
        return result;
    }
}

contract CredChain is ERC721, Ownable, ReentrancyGuard {
    
    // Credit Score Tiers
    enum CreditTier { Poor, Fair, Good, Excellent }
    
    // Collateral Types (addressing pawnshop use case)
    enum CollateralType { 
        Crypto,      // Digital assets (existing crypto holdings)
        Physical,    // Tokenized physical assets (jewelry, electronics, etc.)
        NFT,         // Non-fungible tokens
        Reputation   // Social/reputation based
    }
    
    // Loan Status
    enum LoanStatus { Requested, Active, Repaid, Defaulted, Liquidated }
    
    struct CreditProfile {
        uint256 score;              // Credit score (0-1000)
        CreditTier tier;           // Credit tier
        uint256 totalBorrowed;     // Lifetime borrowed amount
        uint256 totalRepaid;       // Lifetime repaid amount
        uint256 onTimePayments;    // Number of on-time payments
        uint256 latePayments;      // Number of late payments
        uint256 defaults;          // Number of defaults
        uint256 lastUpdated;       // Last score update timestamp
    }
    
    struct Collateral {
        CollateralType collateralType;
        string description;        // Description of physical asset
        uint256 appraisedValue;   // Appraised value by oracles/community
        string ipfsHash;          // IPFS hash for documentation/photos
        bool locked;              // Whether collateral is locked
        address tokenContract;    // For NFT/Token collaterals
        uint256 tokenId;          // For NFT collaterals
    }
    
    struct Loan {
        address borrower;
        address lender;
        uint256 principal;        // Original loan amount
        uint256 interestRate;     // Interest rate (basis points, e.g., 500 = 5%)
        uint256 totalAmount;      // Principal + interest
        uint256 collateralId;     // ID of collateral NFT
        uint256 dueDate;
        uint256 createdAt;
        LoanStatus status;
        uint256 paidAmount;       // Amount paid so far
        bool autoLiquidation;     // Whether to auto-liquidate on default
    }
    
    // State variables
    mapping(address => CreditProfile) public creditProfiles;
    mapping(uint256 => Loan) public loans;
    mapping(uint256 => Collateral) public collaterals;
    mapping(address => uint256[]) public userLoans;
    mapping(address => uint256[]) public userCollaterals;
    
    uint256 public loanCounter;
    uint256 public collateralCounter;
    uint256 public constant MAX_INTEREST_RATE = 5000; // 50% max
    uint256 public constant MIN_COLLATERAL_RATIO = 12000; // 120% min
    uint256 public liquidationGracePeriod = 7 days;
    
    // Events
    event CreditScoreUpdated(address indexed user, uint256 newScore, CreditTier newTier);
    event CollateralDeposited(address indexed user, uint256 collateralId, CollateralType collateralType);
    event LoanRequested(uint256 indexed loanId, address indexed borrower, uint256 amount, uint256 collateralId);
    event LoanFunded(uint256 indexed loanId, address indexed lender, uint256 amount);
    event LoanRepaid(uint256 indexed loanId, uint256 amount);
    event LoanDefaulted(uint256 indexed loanId, address indexed borrower);
    event CollateralLiquidated(uint256 indexed loanId, uint256 indexed collateralId, uint256 recoveredAmount);
    
    constructor() ERC721("CredChain Collateral", "CCC") {}
    
    // ==================== CREDIT SCORING FUNCTIONS ====================
    
    function calculateCreditScore(address user) public view returns (uint256) {
        CreditProfile memory profile = creditProfiles[user];
        
        if (profile.totalBorrowed == 0) {
            return 300; // Base score for new users
        }
        
        // Calculate repayment ratio (0-400 points)
        uint256 repaymentScore = (profile.totalRepaid * 400) / profile.totalBorrowed;
        if (repaymentScore > 400) repaymentScore = 400;
        
        // Calculate payment history score (0-350 points)
        uint256 totalPayments = profile.onTimePayments + profile.latePayments;
        uint256 paymentHistoryScore = totalPayments > 0 ? 
            (profile.onTimePayments * 350) / totalPayments : 0;
        
        // Default penalty (0-200 points deduction)
        uint256 defaultPenalty = profile.defaults * 50;
        if (defaultPenalty > 200) defaultPenalty = 200;
        
        // Account age bonus (0-50 points)
        uint256 ageBonus = block.timestamp > profile.lastUpdated ? 
            ((block.timestamp - profile.lastUpdated) / 86400) / 30 : 0; // 1 point per month
        if (ageBonus > 50) ageBonus = 50;
        
        uint256 score = repaymentScore + paymentHistoryScore + ageBonus + 300;
        if (score > defaultPenalty) {
            score -= defaultPenalty;
        } else {
            score = 300; // Minimum score
        }
        
        return score > 1000 ? 1000 : score;
    }
    
    function updateCreditScore(address user) external {
        uint256 newScore = calculateCreditScore(user);
        CreditTier newTier = getCreditTier(newScore);
        
        creditProfiles[user].score = newScore;
        creditProfiles[user].tier = newTier;
        creditProfiles[user].lastUpdated = block.timestamp;
        
        emit CreditScoreUpdated(user, newScore, newTier);
    }
    
    function getCreditTier(uint256 score) public pure returns (CreditTier) {
        if (score >= 800) return CreditTier.Excellent;
        if (score >= 650) return CreditTier.Good;
        if (score >= 500) return CreditTier.Fair;
        return CreditTier.Poor;
    }
    
    function getInterestRate(address borrower) public view returns (uint256) {
        uint256 score = calculateCreditScore(borrower);
        
        // Interest rates based on credit score (in basis points)
        if (score >= 800) return 300;  // 3% for excellent credit
        if (score >= 650) return 800;  // 8% for good credit
        if (score >= 500) return 1500; // 15% for fair credit
        return 2500; // 25% for poor credit
    }
    
    // ==================== COLLATERAL MANAGEMENT ====================
    
    function depositCollateral(
        CollateralType _type,
        string memory _description,
        uint256 _appraisedValue,
        string memory _ipfsHash,
        address _tokenContract,
        uint256 _tokenId
    ) external returns (uint256) {
        require(_appraisedValue > 0, "Invalid appraised value");
        
        collateralCounter++;
        uint256 collateralId = collateralCounter;
        
        collaterals[collateralId] = Collateral({
            collateralType: _type,
            description: _description,
            appraisedValue: _appraisedValue,
            ipfsHash: _ipfsHash,
            locked: false,
            tokenContract: _tokenContract,
            tokenId: _tokenId
        });
        
        userCollaterals[msg.sender].push(collateralId);
        
        // Mint NFT representing the collateral
        _mint(msg.sender, collateralId);
        
        emit CollateralDeposited(msg.sender, collateralId, _type);
        return collateralId;
    }
    
    function lockCollateral(uint256 _collateralId) internal {
        require(ownerOf(_collateralId) == msg.sender, "Not collateral owner");
        require(!collaterals[_collateralId].locked, "Already locked");
        
        collaterals[_collateralId].locked = true;
    }
    
    function unlockCollateral(uint256 _collateralId) internal {
        collaterals[_collateralId].locked = false;
    }
    
    // ==================== LOAN MANAGEMENT ====================
    
    function requestLoan(
        uint256 _amount,
        uint256 _collateralId,
        uint256 _duration,
        bool _autoLiquidation
    ) external nonReentrant {
        require(_amount > 0, "Invalid loan amount");
        require(_duration > 0, "Invalid duration");
        require(ownerOf(_collateralId) == msg.sender, "Not collateral owner");
        require(!collaterals[_collateralId].locked, "Collateral locked");
        
        uint256 collateralValue = collaterals[_collateralId].appraisedValue;
        require(
            (collateralValue * 10000) / _amount >= MIN_COLLATERAL_RATIO,
            "Insufficient collateral ratio"
        );
        
        uint256 interestRate = getInterestRate(msg.sender);
        uint256 totalAmount = _amount + (_amount * interestRate * _duration) / (365 days * 10000);
        
        loanCounter++;
        uint256 loanId = loanCounter;
        
        loans[loanId] = Loan({
            borrower: msg.sender,
            lender: address(0),
            principal: _amount,
            interestRate: interestRate,
            totalAmount: totalAmount,
            collateralId: _collateralId,
            dueDate: block.timestamp + _duration,
            createdAt: block.timestamp,
            status: LoanStatus.Requested,
            paidAmount: 0,
            autoLiquidation: _autoLiquidation
        });
        
        userLoans[msg.sender].push(loanId);
        lockCollateral(_collateralId);
        
        emit LoanRequested(loanId, msg.sender, _amount, _collateralId);
    }
    
    function fundLoan(uint256 _loanId) external payable nonReentrant {
        Loan storage loan = loans[_loanId];
        require(loan.status == LoanStatus.Requested, "Invalid loan status");
        require(msg.value == loan.principal, "Incorrect amount");
        require(msg.sender != loan.borrower, "Cannot self-fund");
        
        loan.lender = msg.sender;
        loan.status = LoanStatus.Active;
        
        // Transfer funds to borrower
        payable(loan.borrower).transfer(msg.value);
        
        emit LoanFunded(_loanId, msg.sender, msg.value);
    }
    
    function repayLoan(uint256 _loanId) external payable nonReentrant {
        Loan storage loan = loans[_loanId];
        require(loan.status == LoanStatus.Active, "Invalid loan status");
        require(msg.sender == loan.borrower, "Not borrower");
        require(msg.value > 0, "No payment amount");
        
        loan.paidAmount += msg.value;
        
        if (loan.paidAmount >= loan.totalAmount) {
            // Loan fully repaid
            loan.status = LoanStatus.Repaid;
            unlockCollateral(loan.collateralId);
            
            // Update credit profile
            CreditProfile storage profile = creditProfiles[msg.sender];
            profile.totalRepaid += loan.principal;
            if (block.timestamp <= loan.dueDate) {
                profile.onTimePayments++;
            } else {
                profile.latePayments++;
            }
            
            // Return excess payment
            if (loan.paidAmount > loan.totalAmount) {
                payable(msg.sender).transfer(loan.paidAmount - loan.totalAmount);
            }
            
            // Pay lender
            payable(loan.lender).transfer(loan.totalAmount);
        } else {
            // Partial payment
            payable(loan.lender).transfer(msg.value);
        }
        
        emit LoanRepaid(_loanId, msg.value);
    }
    
    function liquidateCollateral(uint256 _loanId) external {
        Loan storage loan = loans[_loanId];
        require(loan.status == LoanStatus.Active, "Invalid loan status");
        require(
            block.timestamp > loan.dueDate + liquidationGracePeriod ||
            msg.sender == loan.lender,
            "Cannot liquidate yet"
        );
        
        loan.status = LoanStatus.Liquidated;
        
        // Update borrower's credit profile (penalty for default)
        CreditProfile storage profile = creditProfiles[loan.borrower];
        profile.defaults++;
        
        // Transfer collateral to lender
        _transfer(loan.borrower, loan.lender, loan.collateralId);
        unlockCollateral(loan.collateralId);
        
        emit CollateralLiquidated(_loanId, loan.collateralId, collaterals[loan.collateralId].appraisedValue);
    }
    
    // ==================== VIEW FUNCTIONS ====================
    
    function getUserLoans(address user) external view returns (uint256[] memory) {
        return userLoans[user];
    }
    
    function getUserCollaterals(address user) external view returns (uint256[] memory) {
        return userCollaterals[user];
    }
    
    function getLoanDetails(uint256 loanId) external view returns (
        address borrower,
        address lender,
        uint256 principal,
        uint256 totalAmount,
        uint256 paidAmount,
        uint256 dueDate,
        LoanStatus status,
        uint256 collateralId
    ) {
        Loan memory loan = loans[loanId];
        return (
            loan.borrower,
            loan.lender,
            loan.principal,
            loan.totalAmount,
            loan.paidAmount,
            loan.dueDate,
            loan.status,
            loan.collateralId
        );
    }
    
    function getCollateralDetails(uint256 collateralId) external view returns (
        CollateralType collateralType,
        string memory description,
        uint256 appraisedValue,
        string memory ipfsHash,
        bool locked
    ) {
        Collateral memory collateral = collaterals[collateralId];
        return (
            collateral.collateralType,
            collateral.description,
            collateral.appraisedValue,
            collateral.ipfsHash,
            collateral.locked
        );
    }
    
    // ==================== ADMIN FUNCTIONS ====================
    
    function setLiquidationGracePeriod(uint256 _period) external onlyOwner {
        liquidationGracePeriod = _period;
    }
    
    function emergencyPause() external onlyOwner {
        // Emergency pause functionality could be implemented here
    }
}