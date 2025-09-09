const { ethers } = require("ethers");

/**
 * Enhanced Credit Score Engine for CredChain
 * Combines on-chain wallet analysis with traditional credit factors
 */

// Credit scoring factors and weights
const SCORING_WEIGHTS = {
    WALLET_AGE: 0.15,           // 15% - How long the wallet has been active
    TRANSACTION_VOLUME: 0.20,   // 20% - Total transaction volume and frequency
    BALANCE_STABILITY: 0.15,    // 15% - Consistency of wallet balance
    DEFI_PARTICIPATION: 0.20,   // 20% - DeFi protocol usage and liquidity provision
    SOCIAL_SIGNALS: 0.10,       // 10% - ENS domains, NFTs, social reputation
    LENDING_HISTORY: 0.20       // 20% - Previous lending platform usage and repayment
};

// DeFi protocol addresses for reputation scoring
const DEFI_PROTOCOLS = {
    UNISWAP_V3: "0xe592427a0aece92de3edee1f18e0157c05861564",
    AAVE: "0x7fc66500c84a76ad7e9c93437bfc5ac33e2ddae9",
    COMPOUND: "0xc00e94cb662c3520282e6f5717214004a7f26888",
    MAKERDAO: "0x9f8f72aa9304c8b593d555f12ef6589cc3a579a2",
    CHAINLINK: "0x514910771af9ca656af840dff83e8264ecf986ca"
};

// ENS and reputation indicators
const REPUTATION_INDICATORS = {
    ENS_DOMAIN: 50,         // Points for having ENS domain
    VERIFIED_NFT: 30,       // Points for holding blue-chip NFTs
    OLD_WALLET: 100,        // Bonus for wallets older than 2 years
    HIGH_VOLUME: 150,       // Bonus for high transaction volume
    DEFI_USER: 100,         // Bonus for active DeFi participation
    STABLE_BALANCE: 75      // Bonus for maintaining stable balance
};

/**
 * Simulate fetching wallet data from blockchain APIs
 * In production, this would use Etherscan, Alchemy, or similar APIs
 */
async function fetchWalletData(walletAddress) {
    // Simulate API data - in production, replace with actual API calls
    const mockData = {
        firstTransaction: Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000 * 3, // 0-3 years ago
        transactionCount: Math.floor(Math.random() * 10000) + 100,
        totalVolume: Math.random() * 1000, // ETH
        currentBalance: Math.random() * 50,  // ETH
        defiInteractions: Math.floor(Math.random() * 50),
        hasENS: Math.random() > 0.7,
        nftCount: Math.floor(Math.random() * 20),
        stablecoinBalance: Math.random() * 10000 // USDC equivalent
    };
    
    return mockData;
}

/**
 * Calculate wallet age score (0-100)
 */
function calculateWalletAgeScore(firstTransaction) {
    const ageInDays = (Date.now() - firstTransaction) / (1000 * 60 * 60 * 24);
    
    if (ageInDays < 30) return 20;      // Very new wallet
    if (ageInDays < 90) return 40;      // New wallet
    if (ageInDays < 365) return 60;     // Moderate age
    if (ageInDays < 730) return 80;     // Mature wallet
    return 100;                         // Very mature wallet (2+ years)
}

/**
 * Calculate transaction volume score (0-100)
 */
function calculateVolumeScore(transactionCount, totalVolume) {
    const volumeScore = Math.min(totalVolume / 10, 50); // Max 50 points for volume
    const countScore = Math.min(transactionCount / 100, 50); // Max 50 points for count
    
    return Math.min(volumeScore + countScore, 100);
}

/**
 * Calculate balance stability score (0-100)
 */
function calculateStabilityScore(currentBalance, totalVolume) {
    if (totalVolume === 0) return 20;
    
    const balanceToVolumeRatio = currentBalance / totalVolume;
    
    // Prefer wallets that maintain some balance relative to their activity
    if (balanceToVolumeRatio > 0.1) return 100;
    if (balanceToVolumeRatio > 0.05) return 80;
    if (balanceToVolumeRatio > 0.01) return 60;
    if (balanceToVolumeRatio > 0.005) return 40;
    return 20;
}

/**
 * Calculate DeFi participation score (0-100)
 */
function calculateDefiScore(defiInteractions, stablecoinBalance) {
    const interactionScore = Math.min(defiInteractions * 2, 60); // Max 60 for interactions
    const stablecoinScore = Math.min(stablecoinBalance / 1000 * 40, 40); // Max 40 for stablecoin holdings
    
    return Math.min(interactionScore + stablecoinScore, 100);
}

/**
 * Calculate social signals score (0-100)
 */
function calculateSocialScore(hasENS, nftCount) {
    let score = 0;
    
    if (hasENS) score += REPUTATION_INDICATORS.ENS_DOMAIN;
    
    // NFT score - diminishing returns
    if (nftCount > 0) {
        score += Math.min(nftCount * 5, REPUTATION_INDICATORS.VERIFIED_NFT);
    }
    
    return Math.min(score, 100);
}

/**
 * Generate explanation factors for the credit score
 */
function generateScoreFactors(components) {
    const factors = [];
    
    if (components.walletAge > 80) factors.push("Mature wallet history");
    if (components.volume > 70) factors.push("High transaction volume");
    if (components.stability > 70) factors.push("Stable balance management");
    if (components.defi > 60) factors.push("Active DeFi participation");
    if (components.social > 40) factors.push("Strong social signals");
    if (components.lending > 70) factors.push("Good lending history");
    
    if (components.walletAge < 40) factors.push("Limited wallet history");
    if (components.volume < 30) factors.push("Low transaction activity");
    if (components.stability < 30) factors.push("Inconsistent balance");
    if (components.defi < 20) factors.push("Limited DeFi experience");
    
    return factors.length > 0 ? factors : ["Standard risk profile"];
}

/**
 * Calculate comprehensive credit score with risk assessment
 */
function calculateRiskFactors(walletData, finalScore) {
    const risks = [];
    
    if (walletData.currentBalance < 0.01) risks.push("Very low current balance");
    if (walletData.transactionCount < 10) risks.push("Minimal transaction history");
    if (walletData.defiInteractions === 0) risks.push("No DeFi experience");
    
    const riskLevel = finalScore > 750 ? "Low" : finalScore > 600 ? "Medium" : finalScore > 400 ? "High" : "Very High";
    
    return { risks, riskLevel };
}

/**
 * Main credit score calculation function
 * @param {string} walletAddress - Ethereum wallet address
 * @returns {Object} Credit score analysis
 */
async function calculateScore(walletAddress) {
    try {
        // Validate wallet address
        if (!ethers.isAddress(walletAddress)) {
            throw new Error("Invalid wallet address");
        }
        
        // Fetch wallet data (in production, use real APIs)
        const walletData = await fetchWalletData(walletAddress);
        
        // Calculate component scores
        const components = {
            walletAge: calculateWalletAgeScore(walletData.firstTransaction),
            volume: calculateVolumeScore(walletData.transactionCount, walletData.totalVolume),
            stability: calculateStabilityScore(walletData.currentBalance, walletData.totalVolume),
            defi: calculateDefiScore(walletData.defiInteractions, walletData.stablecoinBalance),
            social: calculateSocialScore(walletData.hasENS, walletData.nftCount),
            lending: 500 // Base lending score - would be calculated from on-chain lending history
        };
        
        // Calculate weighted final score
        const finalScore = Math.round(
            components.walletAge * SCORING_WEIGHTS.WALLET_AGE +
            components.volume * SCORING_WEIGHTS.TRANSACTION_VOLUME +
            components.stability * SCORING_WEIGHTS.BALANCE_STABILITY +
            components.defi * SCORING_WEIGHTS.DEFI_PARTICIPATION +
            components.social * SCORING_WEIGHTS.SOCIAL_SIGNALS +
            (components.lending / 1000 * 100) * SCORING_WEIGHTS.LENDING_HISTORY
        );
        
        // Ensure score is within bounds
        const boundedScore = Math.max(300, Math.min(850, finalScore));
        
        // Determine credit rating
        let rating;
        if (boundedScore >= 750) rating = "A+";
        else if (boundedScore >= 700) rating = "A";
        else if (boundedScore >= 650) rating = "B+";
        else if (boundedScore >= 600) rating = "B";
        else if (boundedScore >= 550) rating = "C+";
        else if (boundedScore >= 500) rating = "C";
        else rating = "D";
        
        // Generate explanatory factors
        const factors = generateScoreFactors(components);
        const riskAnalysis = calculateRiskFactors(walletData, boundedScore);
        
        return {
            wallet: walletAddress,
            score: boundedScore,
            rating: rating,
            factors: factors,
            components: components,
            riskLevel: riskAnalysis.riskLevel,
            risks: riskAnalysis.risks,
            timestamp: new Date().toISOString(),
            breakdown: {
                walletAge: `${components.walletAge}/100`,
                transactionVolume: `${components.volume}/100`,
                balanceStability: `${components.stability}/100`,
                defiParticipation: `${components.defi}/100`,
                socialSignals: `${components.social}/100`,
                lendingHistory: `${Math.round(components.lending / 10)}/100`
            }
        };
        
    } catch (error) {
        console.error("Error calculating credit score:", error);
        
        // Fallback to simple hash-based scoring for demo purposes
        const hash = walletAddress.slice(2, 6);
        const score = Math.max(300, parseInt(hash, 16) % 851);
        
        return {
            wallet: walletAddress,
            score: score,
            rating: score > 700 ? "A" : score > 600 ? "B" : score > 500 ? "C" : "D",
            factors: ["Simplified scoring due to data unavailability"],
            riskLevel: "Unknown",
            risks: ["Limited data available"],
            timestamp: new Date().toISOString(),
            breakdown: {
                note: "Fallback scoring method used"
            }
        };
    }
}

/**
 * Calculate interest rate based on credit score and collateral
 * @param {number} creditScore - Credit score (300-850)
 * @param {number} collateralRatio - Collateral to loan ratio (e.g., 1.2 for 120%)
 * @returns {number} Interest rate in basis points
 */
function calculateInterestRate(creditScore, collateralRatio = 1.0) {
    let baseRate;
    
    // Base rates by credit score
    if (creditScore >= 750) baseRate = 500;      // 5%
    else if (creditScore >= 700) baseRate = 800; // 8%
    else if (creditScore >= 650) baseRate = 1200; // 12%
    else if (creditScore >= 600) baseRate = 1800; // 18%
    else if (creditScore >= 500) baseRate = 2500; // 25%
    else baseRate = 3500; // 35%
    
    // Adjust for collateral ratio
    const collateralAdjustment = Math.max(0, (1.5 - collateralRatio) * 1000);
    
    return Math.min(5000, baseRate + collateralAdjustment); // Cap at 50%
}

/**
 * Evaluate loan eligibility
 * @param {string} walletAddress - Borrower's wallet
 * @param {number} loanAmount - Requested loan amount in ETH
 * @param {number} collateralValue - Collateral value in ETH
 * @returns {Object} Eligibility assessment
 */
async function evaluateLoanEligibility(walletAddress, loanAmount, collateralValue) {
    const creditAnalysis = await calculateScore(walletAddress);
    const collateralRatio = collateralValue / loanAmount;
    
    const eligible = creditAnalysis.score >= 400 && collateralRatio >= 1.1;
    const interestRate = calculateInterestRate(creditAnalysis.score, collateralRatio);
    
    return {
        eligible: eligible,
        creditScore: creditAnalysis.score,
        interestRate: interestRate,
        collateralRatio: collateralRatio,
        riskLevel: creditAnalysis.riskLevel,
        recommendations: eligible ? 
            ["Loan approved with calculated terms"] : 
            ["Improve credit score", "Increase collateral", "Start with smaller loan"]
    };
}

module.exports = {
    calculateScore,
    calculateInterestRate,
    evaluateLoanEligibility,
    SCORING_WEIGHTS,
    REPUTATION_INDICATORS
};