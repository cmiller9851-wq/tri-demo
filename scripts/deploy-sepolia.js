// Sepolia-only deployment for GLX-USD. Refuses every other network, including
// mainnet and the local Hardhat network. No keys or addresses are stored in
// this repository: supply them through environment variables at run time.
//
// Required environment:
//   SEPOLIA_RPC_URL      Sepolia RPC endpoint (see hardhat.config.js)
//   DEPLOYER_PRIVATE_KEY Testnet-only deployer key (see hardhat.config.js).
//                        Never commit it, never reuse a mainnet key.
//   GLX_SAFE_ADDRESS     Multisig (Safe) that becomes token owner() and
//                        GLXController admin. Must be decided before deploy.
//   GLX_MAX_SUPPLY       Supply cap in base units (decimals decision applies).
//                        Must be decided before deploy; 0 is rejected here so
//                        an uncapped deploy cannot happen by accident.
//
// Sequence (single run, deployer is only a temporary controller/owner):
//   1. Deploy GLX_USD_Token with centralController = deployer (temporary).
//   2. setMaxSupply(GLX_MAX_SUPPLY) while deployer is still owner.
//   3. Deploy GLXController(token, admin = GLX_SAFE_ADDRESS).
//   4. updateCentralController(GLXController) — mint/burn move to Controller.
//   5. transferOwnership(GLX_SAFE_ADDRESS) — governance moves to the Safe.
//   6. Read back owner / centralController / controller admin / cap / supply
//      and fail loudly if any value does not match the intended end state.
//
// After this script the deployer holds no mint, burn, pause, or governance
// power. It does not mint any initial supply.
const { ethers, network } = require("hardhat");

const SEPOLIA_CHAIN_ID = 11155111n;

async function main() {
  if (network.name !== "sepolia") {
    throw new Error(
      "Refusing non-Sepolia network: " + network.name +
      " (run with --network sepolia; there is no mainnet path in this script)"
    );
  }

  const safe = process.env.GLX_SAFE_ADDRESS;
  const cap = process.env.GLX_MAX_SUPPLY;
  if (!ethers.isAddress(safe || "")) {
    throw new Error("Set GLX_SAFE_ADDRESS to the multisig (Safe) address first");
  }
  if (!cap || !/^[0-9]+$/.test(cap) || BigInt(cap) === 0n) {
    throw new Error("Set GLX_MAX_SUPPLY to a non-zero cap in base units first");
  }

  const chainId = (await ethers.provider.getNetwork()).chainId;
  if (chainId !== SEPOLIA_CHAIN_ID) {
    throw new Error("Refusing chainId " + chainId + "; expected Sepolia 11155111");
  }

  const [deployer] = await ethers.getSigners();
  if (!deployer) {
    throw new Error("No deployer account: set DEPLOYER_PRIVATE_KEY (testnet only)");
  }
  if (deployer.address.toLowerCase() === safe.toLowerCase()) {
    throw new Error("Deployer must not be the Safe address");
  }

  // 1-2. Token with temporary deployer controller, then set the cap.
  const token = await (await ethers.getContractFactory("GLX_USD_Token")).deploy(deployer.address);
  await token.waitForDeployment();
  await (await token.setMaxSupply(BigInt(cap))).wait();

  // 3. Controller administered by the Safe.
  const controller = await (await ethers.getContractFactory("GLXController"))
    .deploy(await token.getAddress(), safe);
  await controller.waitForDeployment();

  // 4-5. Rotate mint/burn to the Controller, governance to the Safe.
  await (await token.updateCentralController(await controller.getAddress())).wait();
  await (await token.transferOwnership(safe)).wait();

  // 6. Readback: verify the end state, do not trust the sends alone.
  const readback = {
    network: network.name,
    chainId: Number(chainId),
    token: await token.getAddress(),
    controller: await controller.getAddress(),
    owner: await token.owner(),
    centralController: await token.centralController(),
    controllerAdmin: await controller.admin(),
    name: await token.name(),
    symbol: await token.symbol(),
    decimals: Number(await token.decimals()),
    maxSupply: (await token.maxSupply()).toString(),
    totalSupply: (await token.totalSupply()).toString(),
    paused: await token.paused(),
  };
  const ok =
    readback.owner.toLowerCase() === safe.toLowerCase() &&
    readback.centralController.toLowerCase() === readback.controller.toLowerCase() &&
    readback.controllerAdmin.toLowerCase() === safe.toLowerCase() &&
    readback.maxSupply === BigInt(cap).toString() &&
    readback.totalSupply === "0" &&
    readback.paused === false;
  console.log(JSON.stringify(readback, null, 2));
  if (!ok) {
    throw new Error("Post-deploy readback does not match intended end state; do not use this deployment");
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
