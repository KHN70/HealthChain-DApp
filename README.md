HealthChain: Decentralized Medical Audit Trail

HealthChain is a hybrid decentralized application (DApp) designed to secure medical records using the Ethereum blockchain and IPFS. This project demonstrates a "Separation of Concerns" architecture where sensitive data is stored off-chain while data integrity is verified on-chain.
📁 Project Structure

    /blockchain: Smart contract source code, deployment scripts, and Hardhat configuration.

    /health-web-app: React-based frontend dashboard for patient record management.

🛠️ Tech Stack

    Blockchain: Ethereum (Sepolia Testnet)

    Smart Contracts: Solidity, OpenZeppelin (AccessControl)

    Storage: IPFS (via Pinata API)

    Frontend: React.js, Ethers.js, Axios

    Development Environment: Hardhat

🚀 Setup & Installation
1. Blockchain Environment
Bash

cd blockchain
npm install
# To run unit tests:
npx hardhat test

2. Frontend Environment
Bash

cd health-web-app
npm install
npm start


Smart Contract (Sepolia): 0xD1A8D43eDE0496d7bDC8D6889c1bAddbc338dFF7

## 📚 References & Documentation
This project was built from scratch using the following primary resources:
- OpenZeppelin Contracts (Role-Based Access Control)
- Hardhat Ethereum Development Environment
- Ethers.js v6 Library
- Pinata IPFS Pinning Service