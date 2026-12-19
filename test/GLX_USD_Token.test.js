const { expect } = require("chai");
const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

const ZERO = ethers.ZeroAddress;
const SOURCE = path.join(__dirname, "..", "GLX_USD_Token.sol");

async function deploy() {
  const [deployer, controller, holder, other, newOwner, newController] = await ethers.getSigners();
  const Token = await ethers.getContractFactory("GLX_USD_Token");
  const token = await Token.deploy(controller.address);
  await token.waitForDeployment();
  return { token, deployer, controller, holder, other, newOwner, newController };
}

describe("GLX_USD_Token - source hygiene", function () {
  it("00 source of record contains no Markdown [span_n](start_span)/[span_n](end_span) tokens", function () {
    const src = fs.readFileSync(SOURCE, "utf8");
    expect(src).to.not.match(/\[span_\d+\]\((start|end)_span\)/);
  });
});

describe("GLX_USD_Token - original 17 checks from the Dec 8, 2026 review", function () {
  it("01 deploys on the local Hardhat EVM", async function () {
    const { token } = await deploy();
    expect(await token.getAddress()).to.properAddress;
    expect(await ethers.provider.getCode(await token.getAddress())).to.not.equal("0x");
  });

  it("02 token name is 'GlobalLink Settlement Unit'", async function () {
    const { token } = await deploy();
    expect(await token.name()).to.equal("GlobalLink Settlement Unit");
  });

  it("03 token symbol is 'GLX-USD'", async function () {
    const { token } = await deploy();
    expect(await token.symbol()).to.equal("GLX-USD");
  });

  it("04 initial total supply is zero", async function () {
    const { token } = await deploy();
    expect(await token.totalSupply()).to.equal(0n);
  });

  it("05 inherited Ownable owner initially equals the deployer", async function () {
    const { token, deployer } = await deploy();
    expect(await token.owner()).to.equal(deployer.address);
  });

  it("06 centralController equals the constructor argument", async function () {
    const { token, controller } = await deploy();
    expect(await token.centralController()).to.equal(controller.address);
  });

  it("07 a non-controller cannot mint; the transaction reverts", async function () {
    const { token, other, holder } = await deploy();
    await expect(token.connect(other).mint(holder.address, 100n)).to.be.revertedWith(
      "Only the Central Controller can perform this action"
    );
  });

  it("08 the controller can mint; recipient balance and total supply update", async function () {
    const { token, controller, holder } = await deploy();
    await token.connect(controller).mint(holder.address, 1000n);
    expect(await token.balanceOf(holder.address)).to.equal(1000n);
    expect(await token.totalSupply()).to.equal(1000n);
  });

  it("09 TokensMinted is emitted", async function () {
    const { token, controller, holder } = await deploy();
    await expect(token.connect(controller).mint(holder.address, 1000n))
      .to.emit(token, "TokensMinted")
      .withArgs(holder.address, 1000n);
  });

  it("10 minting does not create a holder-to-controller allowance", async function () {
    const { token, controller, holder } = await deploy();
    await token.connect(controller).mint(holder.address, 1000n);
    expect(await token.allowance(holder.address, controller.address)).to.equal(0n);
  });

  it("11 a non-controller cannot burn; the transaction reverts", async function () {
    const { token, controller, other, holder } = await deploy();
    await token.connect(controller).mint(holder.address, 1000n);
    await expect(token.connect(other).burn(holder.address, 100n)).to.be.revertedWith(
      "Only the Central Controller can perform this action"
    );
  });

  it("12 the controller can burn a holder's balance without allowance", async function () {
    const { token, controller, holder } = await deploy();
    await token.connect(controller).mint(holder.address, 1000n);
    await token.connect(controller).burn(holder.address, 400n);
    expect(await token.balanceOf(holder.address)).to.equal(600n);
    expect(await token.totalSupply()).to.equal(600n);
  });

  it("13 TokensBurned is emitted", async function () {
    const { token, controller, holder } = await deploy();
    await token.connect(controller).mint(holder.address, 1000n);
    await expect(token.connect(controller).burn(holder.address, 400n))
      .to.emit(token, "TokensBurned")
      .withArgs(holder.address, 400n);
  });

  it("14 transferring Ownable ownership does not change centralController", async function () {
    const { token, deployer, controller, newOwner } = await deploy();
    await token.connect(deployer).transferOwnership(newOwner.address);
    expect(await token.owner()).to.equal(newOwner.address);
    expect(await token.centralController()).to.equal(controller.address);
  });

  it("15 the new owner is not automatically a minter", async function () {
    const { token, deployer, holder, newOwner } = await deploy();
    await token.connect(deployer).transferOwnership(newOwner.address);
    await expect(token.connect(newOwner).mint(holder.address, 1n)).to.be.revertedWith(
      "Only the Central Controller can perform this action"
    );
  });

  it("16 the original controller retains mint authority after ownership transfer", async function () {
    const { token, deployer, controller, holder, newOwner } = await deploy();
    await token.connect(deployer).transferOwnership(newOwner.address);
    await token.connect(controller).mint(holder.address, 50n);
    expect(await token.balanceOf(holder.address)).to.equal(50n);
  });

  it("17 a zero controller address is rejected by the constructor", async function () {
    const Token = await ethers.getContractFactory("GLX_USD_Token");
    await expect(Token.deploy(ZERO)).to.be.revertedWith("Controller address cannot be zero");
  });
});

describe("GLX_USD_Token - zero-address guards on mint/burn targets", function () {
  it("18 mint to the zero address reverts", async function () {
    const { token, controller } = await deploy();
    await expect(token.connect(controller).mint(ZERO, 1n)).to.be.revertedWith("Mint recipient cannot be zero");
  });

  it("19 burn from the zero address reverts", async function () {
    const { token, controller } = await deploy();
    await expect(token.connect(controller).burn(ZERO, 1n)).to.be.revertedWith("Burn source cannot be zero");
  });
});

describe("GLX_USD_Token - updateCentralController", function () {
  it("20 owner can rotate the controller", async function () {
    const { token, deployer, newController } = await deploy();
    await token.connect(deployer).updateCentralController(newController.address);
    expect(await token.centralController()).to.equal(newController.address);
  });

  it("21 non-owner (including the controller) cannot rotate; reverts", async function () {
    const { token, controller, other, newController } = await deploy();
    await expect(token.connect(other).updateCentralController(newController.address))
      .to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount")
      .withArgs(other.address);
    await expect(token.connect(controller).updateCentralController(newController.address))
      .to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount")
      .withArgs(controller.address);
  });

  it("22 zero address for the new controller reverts", async function () {
    const { token, deployer, controller } = await deploy();
    await expect(token.connect(deployer).updateCentralController(ZERO)).to.be.revertedWith(
      "Controller address cannot be zero"
    );
    expect(await token.centralController()).to.equal(controller.address);
  });

  it("23 old controller loses mint and burn authority after rotation", async function () {
    const { token, deployer, controller, holder, newController } = await deploy();
    await token.connect(controller).mint(holder.address, 100n);
    await token.connect(deployer).updateCentralController(newController.address);
    await expect(token.connect(controller).mint(holder.address, 1n)).to.be.revertedWith(
      "Only the Central Controller can perform this action"
    );
    await expect(token.connect(controller).burn(holder.address, 1n)).to.be.revertedWith(
      "Only the Central Controller can perform this action"
    );
  });

  it("24 new controller gains mint and burn authority", async function () {
    const { token, deployer, holder, newController } = await deploy();
    await token.connect(deployer).updateCentralController(newController.address);
    await token.connect(newController).mint(holder.address, 100n);
    expect(await token.balanceOf(holder.address)).to.equal(100n);
    await token.connect(newController).burn(holder.address, 40n);
    expect(await token.balanceOf(holder.address)).to.equal(60n);
  });

  it("25 CentralControllerUpdated(old, new) is emitted", async function () {
    const { token, deployer, controller, newController } = await deploy();
    await expect(token.connect(deployer).updateCentralController(newController.address))
      .to.emit(token, "CentralControllerUpdated")
      .withArgs(controller.address, newController.address);
  });

  it("26 rotation works after ownership transfer, by the new owner only (lost-key recovery path)", async function () {
    const { token, deployer, controller, newOwner, newController } = await deploy();
    await token.connect(deployer).transferOwnership(newOwner.address);
    await expect(token.connect(deployer).updateCentralController(newController.address))
      .to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
    await token.connect(newOwner).updateCentralController(newController.address);
    expect(await token.centralController()).to.equal(newController.address);
    expect(await token.centralController()).to.not.equal(controller.address);
  });

  it("27 rotating the controller does not change the owner", async function () {
    const { token, deployer, newController } = await deploy();
    await token.connect(deployer).updateCentralController(newController.address);
    expect(await token.owner()).to.equal(deployer.address);
  });
});

describe("GLX_USD_Token - pause / unpause", function () {
  it("28 owner can pause and unpause", async function () {
    const { token, deployer } = await deploy();
    expect(await token.paused()).to.equal(false);
    await expect(token.connect(deployer).pause()).to.emit(token, "Paused").withArgs(deployer.address);
    expect(await token.paused()).to.equal(true);
    await expect(token.connect(deployer).unpause()).to.emit(token, "Unpaused").withArgs(deployer.address);
    expect(await token.paused()).to.equal(false);
  });

  it("29 non-owner (including the controller) cannot pause or unpause; reverts", async function () {
    const { token, deployer, controller, other } = await deploy();
    await expect(token.connect(other).pause()).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
    await expect(token.connect(controller).pause()).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
    await token.connect(deployer).pause();
    await expect(token.connect(other).unpause()).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
    await expect(token.connect(controller).unpause()).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
  });

  it("30 mint reverts while paused and succeeds after unpause", async function () {
    const { token, deployer, controller, holder } = await deploy();
    await token.connect(deployer).pause();
    await expect(token.connect(controller).mint(holder.address, 10n)).to.be.revertedWithCustomError(
      token,
      "EnforcedPause"
    );
    await token.connect(deployer).unpause();
    await token.connect(controller).mint(holder.address, 10n);
    expect(await token.balanceOf(holder.address)).to.equal(10n);
  });

  it("31 burn reverts while paused and succeeds after unpause", async function () {
    const { token, deployer, controller, holder } = await deploy();
    await token.connect(controller).mint(holder.address, 100n);
    await token.connect(deployer).pause();
    await expect(token.connect(controller).burn(holder.address, 10n)).to.be.revertedWithCustomError(
      token,
      "EnforcedPause"
    );
    await token.connect(deployer).unpause();
    await token.connect(controller).burn(holder.address, 10n);
    expect(await token.balanceOf(holder.address)).to.equal(90n);
  });

  it("32 transfer and transferFrom revert while paused and succeed after unpause", async function () {
    const { token, deployer, controller, holder, other } = await deploy();
    await token.connect(controller).mint(holder.address, 100n);
    await token.connect(holder).approve(other.address, 20n);
    await token.connect(deployer).pause();
    await expect(token.connect(holder).transfer(other.address, 5n)).to.be.revertedWithCustomError(
      token,
      "EnforcedPause"
    );
    await expect(token.connect(other).transferFrom(holder.address, other.address, 5n)).to.be.revertedWithCustomError(
      token,
      "EnforcedPause"
    );
    await token.connect(deployer).unpause();
    await token.connect(holder).transfer(other.address, 5n);
    await token.connect(other).transferFrom(holder.address, other.address, 5n);
    expect(await token.balanceOf(other.address)).to.equal(10n);
    expect(await token.balanceOf(holder.address)).to.equal(90n);
  });
});

describe("GLX_USD_Token - optional max-supply guard", function () {
  it("33 default maxSupply is 0 (uncapped), preserving original mint behavior", async function () {
    const { token, controller, holder } = await deploy();
    expect(await token.maxSupply()).to.equal(0n);
    await token.connect(controller).mint(holder.address, ethers.parseUnits("1000000000", 18));
    expect(await token.totalSupply()).to.equal(ethers.parseUnits("1000000000", 18));
  });

  it("34 owner-set cap is enforced on mint; only owner can set it", async function () {
    const { token, deployer, controller, holder, other } = await deploy();
    await expect(token.connect(other).setMaxSupply(100n)).to.be.revertedWithCustomError(
      token,
      "OwnableUnauthorizedAccount"
    );
    await expect(token.connect(controller).setMaxSupply(100n)).to.be.revertedWithCustomError(
      token,
      "OwnableUnauthorizedAccount"
    );
    await expect(token.connect(deployer).setMaxSupply(100n)).to.emit(token, "MaxSupplyUpdated").withArgs(0n, 100n);
    await token.connect(controller).mint(holder.address, 100n);
    await expect(token.connect(controller).mint(holder.address, 1n)).to.be.revertedWith("Max supply exceeded");
  });

  it("35 cap cannot be set below current supply; setting 0 removes the cap", async function () {
    const { token, deployer, controller, holder } = await deploy();
    await token.connect(controller).mint(holder.address, 100n);
    await expect(token.connect(deployer).setMaxSupply(99n)).to.be.revertedWith("Max supply below current supply");
    await token.connect(deployer).setMaxSupply(100n);
    await token.connect(deployer).setMaxSupply(0n);
    await token.connect(controller).mint(holder.address, 1n);
    expect(await token.totalSupply()).to.equal(101n);
  });
});
