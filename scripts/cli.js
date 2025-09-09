#!/usr/bin/env node

const { ethers } = require("hardhat");
const { Command } = require("commander");
const { calculateScore } = require("../utils/scoreEngine");

const program = new Command();

// Color codes for console output
const colors = {
    reset: '\x1b[0m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
};

function colorize(text, color) {
    return `${colors[color]}${text}${colors.reset}`;
}

async function getContract() {
    try {
        const [signer] = await ethers.getSigners();
        console.log(`Using account: ${colorize(signer.address, 'cyan')}`);
        
        // Try to get deployed contract or use a default address
        const contractAddress = process.env.CREDCHAIN_ADDRESS || "0x5FbDB2315678afecb367f032d93F642f64180aa3";
        const Contract = await ethers.getContractFactory("CredChain");
        return Contract.attach(contractAddress);
    } catch (error) {
        console.error(colorize("Error connecting to contract:", 'red'), error.message);
        process.exit(1);
    }
}

// ==================== CREDIT SCORE COMMANDS ====================

program
    .command("score <wallet>")
    .description("Calculate crypto credit score for a wallet")
    .option("-u, --update", "Update the score on-chain")
    .action(async (wallet, options) => {
        try {
            console.log(colorize(`\n🔍 Analyzing wallet: ${wallet}`, 'blue'));
            
            // Off-chain calculation
            const offChainResult = await calculateScore(wallet);
            console.log(`\n📊 ${colorize('Off-chain Analysis:', 'yellow')}`);
            console.log(`   Score: ${colorize(offChainResult.score, 'green')}`);
            console.log(`   Rating: ${colorize(offChainResult.rating, 'green')}`);
            console.log(`   Factors: ${offChainResult.factors.join(', ')}`);
            
            // On-chain data
            const contract = await getContract();
            const onChainScore = await contract.calculateCreditScore(wallet);
            const profile = await contract.creditProfiles(wallet);
            
            console.log(`\n⛓️  ${colorize('On-chain Data:', 'yellow')}`);
            console.log(`   Current Score: ${colorize(onChainScore.toString(), 'green')}`);
            console.log(`   Total Borrowed: ${ethers.formatEther(profile.totalBorrowed)} ETH`);
            console.log(`   Total Repaid: ${ethers.formatEther(profile.totalRepaid)} ETH`);
            console.log(`   On-time Payments: ${profile.onTimePayments.toString()}`);
            console.log(`   Late Payments: ${profile.latePayments.toString()}`);
            console.log(`   Defaults: ${profile.defaults.toString()}`);
            
            if (options.update) {
                console.log(colorize('\n📝 Updating score on-chain...', 'blue'));
                const tx = await contract.updateCreditScore(wallet);
                await tx.wait();
                console.log(colorize('✅ Score updated successfully!', 'green'));
            }
        } catch (error) {
            console.error(colorize('❌ Error:', 'red'), error.message);
        }
    });

// ==================== COLLATERAL COMMANDS ====================

program
    .command("deposit-collateral")
    .description("Deposit collateral for loans")
    .option("-t, --type <type>", "Collateral type (0=Crypto, 1=Physical, 2=NFT, 3=Reputation)", "0")
    .option("-d, --description <desc>", "Description of the collateral", "Digital Asset")
    .option("-v, --value <value>", "Appraised value in ETH", "1.0")
    .option("-i, --ipfs <hash>", "IPFS hash for documentation", "")
    .option("--token-contract <address>", "Token contract address for NFT/Token collateral", ethers.ZeroAddress)
    .option("--token-id <id>", "Token ID for NFT collateral", "0")
    .action(async (options) => {
        try {
            const contract = await getContract();
            const valueWei = ethers.parseEther(options.value);
            
            console.log(colorize('\n💎 Depositing collateral...', 'blue'));
            console.log(`   Type: ${['Crypto', 'Physical', 'NFT', 'Reputation'][options.type]}`);
            console.log(`   Description: ${options.description}`);
            console.log(`   Value: ${options.value} ETH`);
            
            const tx = await contract.depositCollateral(
                options.type,
                options.description,
                valueWei,
                options.ipfs,
                options.tokenContract,
                options.tokenId
            );
            
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.fragment?.name === 'CollateralDeposited');
            
            if (event) {
                console.log(colorize('✅ Collateral deposited successfully!', 'green'));
                console.log(`   Collateral ID: ${colorize(event.args.collateralId.toString(), 'cyan')}`);
            }
        } catch (error) {
            console.error(colorize('❌ Error:', 'red'), error.message);
        }
    });

program
    .command("list-collateral [wallet]")
    .description("List user's collateral")
    .action(async (wallet) => {
        try {
            const contract = await getContract();
            const [signer] = await ethers.getSigners();
            const userAddress = wallet || signer.address;
            
            const collateralIds = await contract.getUserCollaterals(userAddress);
            
            if (collateralIds.length === 0) {
                console.log(colorize('\n📦 No collateral found', 'yellow'));
                return;
            }
            
            console.log(colorize(`\n💎 Collateral for ${userAddress}:`, 'blue'));
            
            for (const id of collateralIds) {
                const details = await contract.getCollateralDetails(id);
                const types = ['Crypto', 'Physical', 'NFT', 'Reputation'];
                
                console.log(`\n   ${colorize(`ID: ${id}`, 'cyan')}`);
                console.log(`   Type: ${types[details.collateralType]}`);
                console.log(`   Description: ${details.description}`);
                console.log(`   Value: ${ethers.formatEther(details.appraisedValue)} ETH`);
                console.log(`   Status: ${details.locked ? colorize('🔒 Locked', 'red') : colorize('🔓 Available', 'green')}`);
                if (details.ipfsHash) {
                    console.log(`   IPFS: ${details.ipfsHash}`);
                }
            }
        } catch (error) {
            console.error(colorize('❌ Error:', 'red'), error.message);
        }
    });

// ==================== LOAN COMMANDS ====================

program
    .command("request-loan")
    .description("Request a new loan")
    .option("-a, --amount <amount>", "Loan amount in ETH", "0.1")
    .option("-c, --collateral <id>", "Collateral ID", "1")
    .option("-d, --duration <days>", "Loan duration in days", "30")
    .option("--auto-liquidate", "Enable auto-liquidation on default", false)
    .action(async (options) => {
        try {
            const contract = await getContract();
            const amountWei = ethers.parseEther(options.amount);
            const durationSeconds = parseInt(options.duration) * 24 * 60 * 60;
            
            // Get interest rate
            const [signer] = await ethers.getSigners();
            const interestRate = await contract.getInterestRate(signer.address);
            
            console.log(colorize('\n💰 Requesting loan...', 'blue'));
            console.log(`   Amount: ${options.amount} ETH`);
            console.log(`   Collateral ID: ${options.collateral}`);
            console.log(`   Duration: ${options.duration} days`);
            console.log(`   Interest Rate: ${(interestRate / 100).toString()}%`);
            console.log(`   Auto-liquidation: ${options.autoLiquidate ? 'Enabled' : 'Disabled'}`);
            
            const tx = await contract.requestLoan(
                amountWei,
                options.collateral,
                durationSeconds,
                options.autoLiquidate
            );
            
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.fragment?.name === 'LoanRequested');
            
            if (event) {
                console.log(colorize('✅ Loan requested successfully!', 'green'));
                console.log(`   Loan ID: ${colorize(event.args.loanId.toString(), 'cyan')}`);
            }
        } catch (error) {
            console.error(colorize('❌ Error:', 'red'), error.message);
        }
    });

program
    .command("fund-loan <loanId>")
    .description("Fund a loan request")
    .action(async (loanId) => {
        try {
            const contract = await getContract();
            const loanDetails = await contract.getLoanDetails(loanId);
            
            if (loanDetails.lender !== ethers.ZeroAddress) {
                console.log(colorize('❌ Loan already funded', 'red'));
                return;
            }
            
            console.log(colorize('\n🤝 Funding loan...', 'blue'));
            console.log(`   Loan ID: ${loanId}`);
            console.log(`   Amount: ${ethers.formatEther(loanDetails.principal)} ETH`);
            console.log(`   Borrower: ${loanDetails.borrower}`);
            
            const tx = await contract.fundLoan(loanId, {
                value: loanDetails.principal
            });
            
            await tx.wait();
            console.log(colorize('✅ Loan funded successfully!', 'green'));
        } catch (error) {
            console.error(colorize('❌ Error:', 'red'), error.message);
        }
    });

program
    .command("repay-loan <loanId>")
    .description("Repay a loan")
    .option("-a, --amount <amount>", "Repayment amount in ETH (default: full amount)")
    .action(async (loanId, options) => {
        try {
            const contract = await getContract();
            const loanDetails = await contract.getLoanDetails(loanId);
            
            let repayAmount;
            if (options.amount) {
                repayAmount = ethers.parseEther(options.amount);
            } else {
                repayAmount = loanDetails.totalAmount - loanDetails.paidAmount;
            }
            
            console.log(colorize('\n💳 Repaying loan...', 'blue'));
            console.log(`   Loan ID: ${loanId}`);
            console.log(`   Repay Amount: ${ethers.formatEther(repayAmount)} ETH`);
            console.log(`   Remaining: ${ethers.formatEther(loanDetails.totalAmount - loanDetails.paidAmount)} ETH`);
            
            const tx = await contract.repayLoan(loanId, {
                value: repayAmount
            });
            
            await tx.wait();
            console.log(colorize('✅ Payment processed successfully!', 'green'));
        } catch (error) {
            console.error(colorize('❌ Error:', 'red'), error.message);
        }
    });

program
    .command("list-loans [wallet]")
    .description("List user's loans")
    .action(async (wallet) => {
        try {
            const contract = await getContract();
            const [signer] = await ethers.getSigners();
            const userAddress = wallet || signer.address;
            
            const loanIds = await contract.getUserLoans(userAddress);
            
            if (loanIds.length === 0) {
                console.log(colorize('\n📄 No loans found', 'yellow'));
                return;
            }
            
            console.log(colorize(`\n💰 Loans for ${userAddress}:`, 'blue'));
            
            const statusNames = ['Requested', 'Active', 'Repaid', 'Defaulted', 'Liquidated'];
            
            for (const id of loanIds) {
                const details = await contract.getLoanDetails(id);
                
                console.log(`\n   ${colorize(`Loan ID: ${id}`, 'cyan')}`);
                console.log(`   Principal: ${ethers.formatEther(details.principal)} ETH`);
                console.log(`   Total Amount: ${ethers.formatEther(details.totalAmount)} ETH`);
                console.log(`   Paid: ${ethers.formatEther(details.paidAmount)} ETH`);
                console.log(`   Status: ${colorize(statusNames[details.status], details.status === 2 ? 'green' : 'yellow')}`);
                console.log(`   Due Date: ${new Date(Number(details.dueDate) * 1000).toLocaleDateString()}`);
                console.log(`   Collateral ID: ${details.collateralId}`);
                if (details.lender !== ethers.ZeroAddress) {
                    console.log(`   Lender: ${details.lender}`);
                }
            }
        } catch (error) {
            console.error(colorize('❌ Error:', 'red'), error.message);
        }
    });

program
    .command("liquidate <loanId>")
    .description("Liquidate defaulted loan collateral")
    .action(async (loanId) => {
        try {
            const contract = await getContract();
            
            console.log(colorize('\n⚡ Liquidating collateral...', 'blue'));
            console.log(`   Loan ID: ${loanId}`);
            
            const tx = await contract.liquidateCollateral(loanId);
            await tx.wait();
            
            console.log(colorize('✅ Collateral liquidated successfully!', 'green'));
        } catch (error) {
            console.error(colorize('❌ Error:', 'red'), error.message);
        }
    });

// ==================== UTILITY COMMANDS ====================

program
    .command("status")
    .description("Show overall system status")
    .action(async () => {
        try {
            const contract = await getContract();
            const [signer] = await ethers.getSigners();
            
            console.log(colorize('\n📊 CredChain System Status', 'blue'));
            console.log(`   Contract Address: ${colorize(await contract.getAddress(), 'cyan')}`);
            console.log(`   Current User: ${colorize(signer.address, 'cyan')}`);
            
            const loanCounter = await contract.loanCounter();
            const collateralCounter = await contract.collateralCounter();
            
            console.log(`   Total Loans: ${loanCounter.toString()}`);
            console.log(`   Total Collateral Items: ${collateralCounter.toString()}`);
            
            // User's credit score
            const score = await contract.calculateCreditScore(signer.address);
            const profile = await contract.creditProfiles(signer.address);
            const tiers = ['Poor', 'Fair', 'Good', 'Excellent'];
            
            console.log(`\n   ${colorize('Your Credit Profile:', 'yellow')}`);
            console.log(`   Score: ${colorize(score.toString(), 'green')}`);
            console.log(`   Tier: ${colorize(tiers[profile.tier], 'green')}`);
            console.log(`   Interest Rate: ${(await contract.getInterestRate(signer.address) / 100).toString()}%`);
        } catch (error) {
            console.error(colorize('❌ Error:', 'red'), error.message);
        }
    });

program
    .command("deploy")
    .description("Deploy the CredChain contract")
    .action(async () => {
        try {
            console.log(colorize('\n🚀 Deploying CredChain contract...', 'blue'));
            
            const [deployer] = await ethers.getSigners();
            console.log(`   Deploying with account: ${deployer.address}`);
            
            const Contract = await ethers.getContractFactory("CredChain");
            const contract = await Contract.deploy();
            await contract.waitForDeployment();
            
            const address = await contract.getAddress();
            
            console.log(colorize('✅ Contract deployed successfully!', 'green'));
            console.log(`   Address: ${colorize(address, 'cyan')}`);
            console.log(`   Transaction: ${colorize(contract.deploymentTransaction().hash, 'cyan')}`);
            console.log(`\n   ${colorize('Set this address as CREDCHAIN_ADDRESS environment variable:', 'yellow')}`);
            console.log(`   export CREDCHAIN_ADDRESS=${address}`);
        } catch (error) {
            console.error(colorize('❌ Deployment failed:', 'red'), error.message);
        }
    });

// Help and version
program
    .name('credchain')
    .description('CredChain CLI - Decentralized Credit Scoring & Pawnshop Lending')
    .version('1.0.0');

program.parse(process.argv);