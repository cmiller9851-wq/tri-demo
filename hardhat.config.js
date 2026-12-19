// Hardhat configuration for GLX_USD_Token.sol.
// Local Hardhat network by default. The only public network defined is
// Sepolia (testnet, chainId 11155111), and only via environment variables:
// no RPC URL, address, or signing key is stored in this repository.
// There is deliberately no mainnet network entry.
require("@nomicfoundation/hardhat-toolbox");

const deployerKey = process.env.DEPLOYER_PRIVATE_KEY;

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.28",
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    hardhat: { chainId: 31337 },
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "",
      // Testnet-only deployer key from the environment; empty when unset so
      // compile/test never need a key. Never commit a real key.
      accounts: deployerKey ? [deployerKey] : [],
      chainId: 11155111,
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};
