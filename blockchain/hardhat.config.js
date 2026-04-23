require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

// Load environment variables with placeholders for local testing
const SEPOLIA_RPC_URL    = process.env.SEPOLIA_RPC_URL    || "https://rpc.sepolia.org";
const PRIVATE_KEY        = process.env.PRIVATE_KEY        || "0x" + "0".repeat(64);
const ETHERSCAN_API_KEY  = process.env.ETHERSCAN_API_KEY  || "";

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },

  networks: {
    // Default local network
    hardhat: {},

    // Sepolia Testnet configuration
    sepolia: {
      url: SEPOLIA_RPC_URL,
      accounts: [PRIVATE_KEY],
      chainId: 11155111,
    },
  },

  // Configuration for contract verification on Etherscan
  etherscan: {
    apiKey: {
      sepolia: ETHERSCAN_API_KEY,
    },
  },

  // Gas reporting configuration (activated via REPORT_GAS=true)
  gasReporter: {
    enabled: process.env.REPORT_GAS !== undefined,
    currency: "USD",
    outputFile: "gas-report.txt",
    noColors: true,
  },

  // Custom project paths
  paths: {
    sources:   "./contracts",
    tests:     "./test",
    cache:     "./cache",
    artifacts: "./artifacts",
  },
};