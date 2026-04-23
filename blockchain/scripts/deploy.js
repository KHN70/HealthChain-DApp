// Command: npx hardhat run scripts/deploy.js --network sepolia

const { ethers, run, network } = require("hardhat");

// Blocks to wait before triggering Etherscan verification
const CONFIRMATION_BLOCKS = 5;

async function main() {
  // 1. Get deployer account
  const [deployer] = await ethers.getSigners();

  console.log("=".repeat(60));
  console.log("  HealthData — Deployment Script");
  console.log("=".repeat(60));
  console.log(`  Network   : ${network.name}`);
  console.log(`  Deployer  : ${deployer.address}`);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`  Balance   : ${ethers.formatEther(balance)} ETH`);
  console.log("-".repeat(60));

  // 2. Deployment
  console.log("\n[1/3] Deploying HealthData contract...");

  const HealthDataFactory = await ethers.getContractFactory("HealthData");
  const healthData = await HealthDataFactory.deploy();

  await healthData.waitForDeployment();
  const contractAddress = await healthData.getAddress();

  console.log(`\n✅ HealthData deployed successfully!`);
  console.log(`   Contract Address : ${contractAddress}`);
  console.log(`   Transaction Hash : ${healthData.deploymentTransaction().hash}`);

  // 3. Confirmations (Required for Etherscan indexing)
  if (network.name !== "hardhat" && network.name !== "localhost") {
    console.log(
      `\n[2/3] Waiting for ${CONFIRMATION_BLOCKS} block confirmations...`
    );

    await healthData
      .deploymentTransaction()
      .wait(CONFIRMATION_BLOCKS);

    console.log(`   ✅ ${CONFIRMATION_BLOCKS} confirmations received.`);

    // 4. Etherscan Verification
    console.log("\n[3/3] Submitting to Etherscan...");

    try {
      await run("verify:verify", {
        address: contractAddress,
        constructorArguments: [], 
      });

      console.log(`\n🎉 Contract verified on Etherscan!`);
      console.log(
        `   View at: https://sepolia.etherscan.io/address/${contractAddress}#code`
      );
    } catch (verifyError) {
      // Handle "Already Verified" case
      if (verifyError.message.toLowerCase().includes("already verified")) {
        console.log("   ℹ️ Contract already verified.");
      } else {
        console.error(
          `\n⚠️ Verification failed (deployment success):\n   ${verifyError.message}`
        );
      }
    }
  } else {
    console.log("\n[2/3] Skipping block confirmations (local network).");
    console.log("[3/3] Skipping Etherscan verification (local network).");
  }

  // Final Summary
  console.log("\n" + "=".repeat(60));
  console.log("  Deployment Summary");
  console.log("=".repeat(60));
  console.log(`  Contract : HealthData`);
  console.log(`  Address  : ${contractAddress}`);
  console.log(`  Network  : ${network.name}`);
  console.log("=".repeat(60) + "\n");
}

main().catch((error) => {
  console.error("\n❌ Deployment failed:", error);
  process.exitCode = 1;
});