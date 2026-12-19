// Local wiring sequence. Refuses non-local networks. No keys, no funds.
const { ethers, network } = require("hardhat");
async function deployStack(signers, capEther = "1000000") {
  const [deployer, o1, o2, o3] = signers;
  const Multi = await ethers.getContractFactory("QPSMultiSig");
  const multisig = await Multi.deploy([o1.address, o2.address, o3.address], 2);
  await multisig.waitForDeployment();
  const ms = await multisig.getAddress();
  const Token = await ethers.getContractFactory("GLX_USD_Token");
  const token = await Token.deploy(deployer.address); await token.waitForDeployment();
  await token.setMaxSupply(ethers.parseEther(capEther));
  const Ctrl = await ethers.getContractFactory("GLXController");
  const controller = await Ctrl.deploy(await token.getAddress(), ms);
  await controller.waitForDeployment();
  await token.updateCentralController(await controller.getAddress());
  await token.transferOwnership(ms);
  const t = await token.getAddress();
  const mk = async (name, args) => { const F = await ethers.getContractFactory(name);
    const c = await F.deploy(...args); await c.waitForDeployment(); return c; };
  const validator = await mk("DPoSValidatorGLX", [t, ms, 60, 500]);
  const escrow = await mk("EscrowGLX", [t, ms]);
  const treasury = await mk("TreasuryGLX", [t, ms]);
  const governance = await mk("GovernanceGLX", [t]);
  const anchor = await mk("ArweaveAnchorRegistry", [ms]);
  const intents = await mk("IntentRegistry", [ms]);
  return { multisig, token, controller, validator, escrow, treasury, governance, anchor, intents };
}
// Execute a call through the 2-of-3 multisig (owner1 submits, owner2 confirms).
async function viaMultisig(multisig, o1, o2, target, iface, fn, args) {
  const data = iface.encodeFunctionData(fn, args);
  const id = await multisig.txCount();
  await multisig.connect(o1).submit(await target.getAddress(), 0, data);
  await multisig.connect(o2).confirm(id);
  return multisig.connect(o1).execute(id);
}
if (require.main === module) {
  (async () => {
    if (!["hardhat", "localhost"].includes(network.name))
      throw new Error("local only: refusing network " + network.name);
    const s = await ethers.getSigners();
    const stack = await deployStack(s);
    for (const [k, v] of Object.entries(stack)) console.log(k, await v.getAddress());
    console.log("owner", await stack.token.owner(), "controller", await stack.token.centralController());
  })().catch(e => { console.error(e); process.exit(1); });
}
module.exports = { deployStack, viaMultisig };
