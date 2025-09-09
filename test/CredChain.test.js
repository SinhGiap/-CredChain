const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CredChain", function () {
  let credchain;
  let owner, borrower, lender;
  let collateralId;

  beforeEach(async function () {
    [owner, borrower, lender] = await ethers.getSigners();
    
    const CredChain = await ethers.getContractFactory("CredChain");
    credchain = await CredChain.deploy();
    await credchain.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should deploy successfully", async function () {
      expect(await credchain.getAddress()).to.be.properAddress;
    });

    it("Should set the correct owner", async function () {
      expect(await credchain.owner()).to.equal(owner.address);
    });
  });

  describe("Credit Scoring", function () {
    it("Should calculate initial credit score", async function () {
      const score = await credchain.calculateCreditScore(borrower.address);
      expect(score).to.equal(300); // Base score for new users
    });

    it("Should update credit score", async function () {
      await credchain.connect(borrower).updateCreditScore(borrower.address);
      const profile = await credchain.creditProfiles(borrower.address);
      expect(profile.score).to.be.gte(300);
    });

    it("Should determine correct credit tier", async function () {
      const tier = await credchain.getCreditTier(800);
      expect(tier).to.equal(3); // Excellent tier (800+ score)
    });
  });

  describe("Collateral Management", function () {
    it("Should deposit collateral successfully", async function () {
      const tx = await credchain.connect(borrower).depositCollateral(
        0, // Crypto type
        "Test ETH Collateral",
        ethers.parseEther("1.0"),
        "QmTestHash",
        ethers.ZeroAddress,
        0
      );

      const receipt = await tx.wait();
      const event = receipt.logs.find(log => log.fragment?.name === 'CollateralDeposited');
      expect(event).to.not.be.undefined;
      
      collateralId = event.args.collateralId;
      expect(collateralId).to.equal(1);
    });

    it("Should mint NFT for collateral", async function () {
      await credchain.connect(borrower).depositCollateral(
        1, // Physical type
        "Gold Ring",
        ethers.parseEther("0.5"),
        "QmGoldRingHash", 
        ethers.ZeroAddress,
        0
      );

      expect(await credchain.ownerOf(1)).to.equal(borrower.address);
    });

    it("Should track user collaterals", async function () {
      await credchain.connect(borrower).depositCollateral(
        0, "Test Collateral", ethers.parseEther("1.0"), "", ethers.ZeroAddress, 0
      );

      const userCollaterals = await credchain.getUserCollaterals(borrower.address);
      expect(userCollaterals).to.have.lengthOf(1);
      expect(userCollaterals[0]).to.equal(1);
    });
  });

  describe("Loan Management", function () {
    beforeEach(async function () {
      // Deposit collateral first
      await credchain.connect(borrower).depositCollateral(
        0, "Test Collateral", ethers.parseEther("2.0"), "", ethers.ZeroAddress, 0
      );
      collateralId = 1;
    });

    it("Should request loan successfully", async function () {
      const loanAmount = ethers.parseEther("1.0");
      const duration = 30 * 24 * 60 * 60; // 30 days

      const tx = await credchain.connect(borrower).requestLoan(
        loanAmount,
        collateralId,
        duration,
        false
      );

      const receipt = await tx.wait();
      const event = receipt.logs.find(log => log.fragment?.name === 'LoanRequested');
      expect(event).to.not.be.undefined;
      expect(event.args.borrower).to.equal(borrower.address);
      expect(event.args.amount).to.equal(loanAmount);
    });

    it("Should enforce minimum collateral ratio", async function () {
      const loanAmount = ethers.parseEther("2.0"); // Requesting more than collateral
      const duration = 30 * 24 * 60 * 60;

      await expect(
        credchain.connect(borrower).requestLoan(loanAmount, collateralId, duration, false)
      ).to.be.revertedWith("Insufficient collateral ratio");
    });

    it("Should fund loan successfully", async function () {
      const loanAmount = ethers.parseEther("1.0");
      const duration = 30 * 24 * 60 * 60;

      // Request loan
      await credchain.connect(borrower).requestLoan(loanAmount, collateralId, duration, false);
      const loanId = 1;

      // Fund loan
      const tx = await credchain.connect(lender).fundLoan(loanId, {
        value: loanAmount
      });

      const receipt = await tx.wait();
      const event = receipt.logs.find(log => log.fragment?.name === 'LoanFunded');
      expect(event).to.not.be.undefined;
      expect(event.args.lender).to.equal(lender.address);
    });

    it("Should repay loan successfully", async function () {
      const loanAmount = ethers.parseEther("1.0");
      const duration = 30 * 24 * 60 * 60;

      // Request and fund loan
      await credchain.connect(borrower).requestLoan(loanAmount, collateralId, duration, false);
      await credchain.connect(lender).fundLoan(1, { value: loanAmount });

      // Get loan details for repayment amount
      const loanDetails = await credchain.getLoanDetails(1);
      
      // Repay loan
      const tx = await credchain.connect(borrower).repayLoan(1, {
        value: loanDetails.totalAmount
      });

      const receipt = await tx.wait();
      const event = receipt.logs.find(log => log.fragment?.name === 'LoanRepaid');
      expect(event).to.not.be.undefined;

      // Check loan status
      const finalLoanDetails = await credchain.getLoanDetails(1);
      expect(finalLoanDetails.status).to.equal(2); // Repaid status
    });
  });

  describe("Interest Rate Calculation", function () {
    it("Should calculate correct interest rates based on credit score", async function () {
      // Test different credit scores
      const excellentRate = await credchain.getInterestRate(borrower.address);
      
      // Mock a borrower with transactions to improve score
      // (In real test, you'd need to simulate transaction history)
      expect(excellentRate).to.be.gte(300); // At least 3% for new users
    });
  });

  describe("Security", function () {
    it("Should prevent unauthorized collateral operations", async function () {
      await credchain.connect(borrower).depositCollateral(
        0, "Test", ethers.parseEther("1.0"), "", ethers.ZeroAddress, 0
      );

      // Try to request loan with someone else's collateral
      await expect(
        credchain.connect(lender).requestLoan(
          ethers.parseEther("0.5"), 1, 30 * 24 * 60 * 60, false
        )
      ).to.be.revertedWith("Not collateral owner");
    });

    it("Should prevent double funding", async function () {
      await credchain.connect(borrower).depositCollateral(
        0, "Test", ethers.parseEther("2.0"), "", ethers.ZeroAddress, 0
      );
      
      await credchain.connect(borrower).requestLoan(
        ethers.parseEther("1.0"), 1, 30 * 24 * 60 * 60, false
      );

      // First funding
      await credchain.connect(lender).fundLoan(1, { value: ethers.parseEther("1.0") });

      // Try to fund again
      await expect(
        credchain.connect(lender).fundLoan(1, { value: ethers.parseEther("1.0") })
      ).to.be.revertedWith("Invalid loan status");
    });
  });
});
