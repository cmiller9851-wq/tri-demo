// GLX contract-stack Sepolia deploy. Refuses every non-Sepolia network.
// Signers: config/sepolia-signers.json (Cory-selected 2-of-3 EOAs, verified 2026-12-19).
// Deployer key: supplied only via DEPLOYER_PRIVATE_KEY env at run time in Cory's
// terminal / secure entry. Never stored in repo, never in chat.
// Cap: config maxSupplyGLX = 10,000,000 GLX-USD (Cory, 2026-12-19);
// GLX_MAX_SUPPLY_ETHER env may override. Decimals fixed 18 (code default).
const { ethers, network } = require("hardhat");
const cfg = require("../config/sepolia-signers.json");

async function main() {
  if (network.name !== "sepolia") throw new Error("refusing network " + network.name + ": Sepolia only");
  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  if (chainId !== 11155111) throw new Error("refusing chainId " + chainId);
  const cap = process.env.GLX_MAX_SUPPLY_ETHER || cfg.maxSupplyGLX;
  if (!cap || Number(cap) <= 0) throw new Error("GLX_MAX_SUPPLY_ETHER non-zero required");
  if (ethers.parseEther(String(cap)).toString() !== cfg.maxSupplyBaseUnits && !process.env.GLX_MAX_SUPPLY_ETHER)
    throw new Error("config cap base-units mismatch");
  const signers = cfg.signers.map(s => ethers.getAddress(s.address.toLowerCase()));
  if (new Set(signers).size !== 3) throw new Error("signers must be 3 unique");
  for (const a of signers) {
    const code = await ethers.provider.getCode(a);
    if (code !== "0x") throw new Error("signer is not EOA on Sepolia: " + a);
    const bal = await ethers.provider.getBalance(a);
    console.log("signer", a, "sepoliaETH", ethers.formatEther(bal), bal === 0n ? "FAUCET TOP-UP NEEDED" : "");
  }
  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error("no deployer: set DEPLOYER_PRIVATE_KEY env (secure entry only)");
  console.log("deployer", deployer.address, "sepoliaETH", ethers.formatEther(await ethers.provider.getBalance(deployer.address)));

  const Multi = await ethers.getContractFactory("QPSMultiSig");
  const multisig = await Multi.deploy(signers, cfg.threshold); await multisig.waitForDeployment();
  const ms = await multisig.getAddress();
  const Token = await ethers.getContractFactory("GLX_USD_Token");
  const token = await Token.deploy(deployer.address); await token.waitForDeployment();
  await (await token.setMaxSupply(ethers.parseEther(cap))).wait();
  const Ctrl = await ethers.getContractFactory("GLXController");
  const controller = await Ctrl.deploy(await token.getAddress(), ms); await controller.waitForDeployment();
  await (await token.updateCentralController(await controller.getAddress())).wait();
  await (await token.transferOwnership(ms)).wait();
  const t = await token.getAddress();
  const mk = async (n, args) => { const F = await ethers.getContractFactory(n); const c = await F.deploy(...args); await c.waitForDeployment(); return c; };
  const out = { network: "sepolia", chainId, multisig: ms, token: t, controller: await controller.getAddress(),
    validator: await (await mk("DPoSValidatorGLX", [t, ms, 60, 500])).getAddress(),
    escrow: await (await mk("EscrowGLX", [t, ms])).getAddress(),
    treasury: await (await mk("TreasuryGLX", [t, ms])).getAddress(),
    governance: await (await mk("GovernanceGLX", [t])).getAddress(),
    anchor: await (await mk("ArweaveAnchorRegistry", [ms])).getAddress(),
    intents: await (await mk("IntentRegistry", [ms])).getAddress(),
    owner: await token.owner(), centralController: await token.centralController(),
    maxSupply: (await token.maxSupply()).toString(), decimals: Number(await token.decimals()), signers, threshold: cfg.threshold };
  if (out.owner !== ms) throw new Error("owner readback mismatch");
  if (out.centralController !== out.controller) throw new Error("controller readback mismatch");
  console.log(JSON.stringify(out, null, 2));
}
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
