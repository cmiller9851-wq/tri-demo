const { expect } = require("chai");
const { ethers } = require("hardhat");
const { deployStack, viaMultisig } = require("../scripts/deploy-local");
const E = ethers.parseEther;
describe("QPS contract stack wired (local only)", function () {
  it("multisig governs mint, stake, escrow, treasury, vote, anchor, pause", async function () {
    const [deployer, o1, o2, o3, alice, bob] = await ethers.getSigners();
    const S = await deployStack([deployer, o1, o2, o3]);
    const { multisig, token, controller, validator, escrow, treasury, governance, anchor, intents } = S;
    // wiring read-back
    expect(await token.owner()).to.equal(await multisig.getAddress());
    expect(await token.centralController()).to.equal(await controller.getAddress());
    expect(await controller.admin()).to.equal(await multisig.getAddress());
    // deployer locked out; single owner cannot execute alone
    await expect(token.mint(alice.address, 1n)).to.be.reverted;
    const mintData = controller.interface.encodeFunctionData("mint", [alice.address, E("1000")]);
    await multisig.connect(o1).submit(await controller.getAddress(), 0, mintData);
    await expect(multisig.connect(o1).execute(0)).to.be.revertedWith("below threshold");
    await multisig.connect(o2).confirm(0); await multisig.connect(o3).execute(0);
    expect(await token.balanceOf(alice.address)).to.equal(E("1000"));
    // fund treasury + reward pool via multisig mint
    await viaMultisig(multisig, o1, o2, controller, controller.interface, "mint",
      [await treasury.getAddress(), E("500")]);
    await viaMultisig(multisig, o1, o2, controller, controller.interface, "mint", [alice.address, E("100")]);
    await token.connect(alice).approve(await validator.getAddress(), E("300"));
    await validator.connect(alice).fundPool(E("100"));
    await validator.connect(alice).stake(E("200"));
    expect(await validator.totalStaked()).to.equal(E("200"));
    await validator.connect(alice).claimRewards(); // 5% of 200 = 10
    expect(await token.balanceOf(alice.address)).to.equal(E("810"));
    await expect(validator.connect(alice).unstake(E("200"))).to.be.revertedWith("cooldown");
    await validator.connect(alice).requestUnstake();
    await ethers.provider.send("evm_increaseTime", [61]);
    await ethers.provider.send("evm_mine", []);
    await validator.connect(alice).unstake(E("200"));
    // escrow: alice pays bob, multisig releases; second deal refunded
    await token.connect(alice).approve(await escrow.getAddress(), E("150"));
    await escrow.connect(alice).fund(bob.address, E("100"));
    await escrow.connect(alice).fund(bob.address, E("50"));
    await expect(escrow.connect(alice).release(0)).to.be.revertedWith("arbiter");
    await viaMultisig(multisig, o1, o2, escrow, escrow.interface, "release", [0]);
    await viaMultisig(multisig, o1, o2, escrow, escrow.interface, "refund", [1]);
    expect(await token.balanceOf(bob.address)).to.equal(E("100"));
    // treasury release only via multisig
    await expect(treasury.connect(alice).releaseFunds(bob.address, E("1"), ethers.ZeroHash))
      .to.be.revertedWith("admin");
    await viaMultisig(multisig, o1, o2, treasury, treasury.interface, "releaseFunds",
      [bob.address, E("50"), ethers.id("memo")]);
    expect(await treasury.balance()).to.equal(E("450"));
    // governance vote + anchor + intent via multisig admin
    await governance.connect(alice).create(ethers.id("action"), 60);
    await governance.connect(alice).castVote(0, true);
    await governance.connect(bob).castVote(0, false);
    await ethers.provider.send("evm_increaseTime", [61]); await ethers.provider.send("evm_mine", []);
    expect(await governance.isPassed(0)).to.equal(true);
    await viaMultisig(multisig, o1, o2, anchor, anchor.interface, "storeArweaveTXID",
      ["XRmHlMlv9bpXJlpe6SUeBRLC606eol2qsTLpslKZkEc"]);
    expect(await anchor.verifyArweaveTX("XRmHlMlv9bpXJlpe6SUeBRLC606eol2qsTLpslKZkEc")).to.equal(true);
    await intents.connect(alice).declare(ethers.id("intent"));
    await viaMultisig(multisig, o1, o2, intents, intents.interface, "verify", [0]);
    // emergency pause only via multisig (token owner)
    await viaMultisig(multisig, o1, o2, token, token.interface, "pause", []);
    await expect(token.connect(alice).transfer(bob.address, 1n))
      .to.be.revertedWithCustomError(token, "EnforcedPause");
    await viaMultisig(multisig, o1, o2, token, token.interface, "unpause", []);
    // cap still enforced through controller
    await expect(viaMultisig(multisig, o1, o2, controller, controller.interface, "mint",
      [alice.address, E("1000000")])).to.be.reverted;
  });
  it("rejects bad multisig config", async function () {
    const [, o1] = await ethers.getSigners();
    const M = await ethers.getContractFactory("QPSMultiSig");
    await expect(M.deploy([o1.address], 2)).to.be.revertedWith("bad threshold");
    await expect(M.deploy([o1.address, o1.address], 1)).to.be.revertedWith("bad owner");
  });
});
