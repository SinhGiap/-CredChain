const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Deploying CredChain contract...");

  // Get deployer account
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)), "ETH");

  // Deploy the contract
  const CredChain = await ethers.getContractFactory("CredChain");
  console.log("📝 Contract compilation successful");

  const credchain = await CredChain.deploy();
  await credchain.waitForDeployment();

  const address = await credchain.getAddress();
  console.log("✅ CredChain deployed to:", address);
  console.log("📋 Transaction hash:", credchain.deploymentTransaction().hash);

  // Get network info
  const networkName = deployer.provider._network?.name || 'localhost';
  
  // Save deployment info
  const deploymentInfo = {
    address: address,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    network: networkName,
    txHash: credchain.deploymentTransaction().hash
  };

  console.log("\n📊 Deployment Summary:");
  console.log("=====================================");
  console.log(`Contract Address: ${address}`);
  console.log(`Network: ${networkName}`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Gas Used: ${credchain.deploymentTransaction().gasLimit?.toString() || 'N/A'}`);
  console.log("=====================================");

  console.log("\n🔧 Next Steps:");
  console.log("1. Set CREDCHAIN_ADDRESS environment variable:");
  console.log(`   export CREDCHAIN_ADDRESS=${address}`);
  console.log("2. Verify contract on Etherscan (if on testnet/mainnet):");
  console.log(`   npx hardhat verify --network ${networkName} ${address}`);
  console.log("3. Test the CLI:");
  console.log("   npm run cli status");

  return deploymentInfo;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
