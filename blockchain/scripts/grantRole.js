
const hre = require("hardhat");

async function main() {
  const contractAddress = "0xD1A8D43eDE0496d7bDC8D6889c1bAddbc338dFF7";
  
  // For security, use an environment variable or a local config file
  // DO NOT commit real private keys to public repositories
  const privateKey = process.env.PRIVATE_KEY || "0xYOUR_PRIVATE_KEY_HERE";
  
  const wallet = new hre.ethers.Wallet(privateKey);
  const HealthData = await hre.ethers.getContractAt("HealthData", contractAddress);
  const PATIENT_ROLE = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("PATIENT_ROLE"));

  console.log(`Targeting Wallet: ${wallet.address}`);
  console.log("Granting PATIENT_ROLE...");

  const tx = await HealthData.grantRole(PATIENT_ROLE, wallet.address);
  await tx.wait();
  
  console.log("✅ Success: Role granted to the specified address.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});