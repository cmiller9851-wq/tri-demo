const {expect}=require("chai");
const {ethers}=require("hardhat");
describe("GLX_USD_Token + GLXController deploy sequence (local only)",function(){
 it("deployer temp controller -> Controller -> Safe-like owner, cap, pause",async function(){
  const [deployer,safe,alice,bob]=await ethers.getSigners();
  const Token=await ethers.getContractFactory("GLX_USD_Token");
  const token=await Token.deploy(deployer.address); await token.waitForDeployment();
  expect(await token.name()).to.equal("GlobalLink Settlement Unit");
  expect(await token.symbol()).to.equal("GLX-USD");
  expect(await token.decimals()).to.equal(18n);
  await token.setMaxSupply(ethers.parseEther("1000000"));
  const Ctrl=await ethers.getContractFactory("GLXController");
  const ctrl=await Ctrl.deploy(await token.getAddress(),safe.address); await ctrl.waitForDeployment();
  await token.updateCentralController(await ctrl.getAddress());
  await token.transferOwnership(safe.address);
  // deployer can no longer mint or govern
  await expect(token.mint(alice.address,1n)).to.be.revertedWith("Only the Central Controller can perform this action");
  await expect(token.pause()).to.be.revertedWithCustomError(token,"OwnableUnauthorizedAccount");
  // admin (multisig stand-in) mints via controller only
  await ctrl.connect(safe).mint(alice.address,ethers.parseEther("100"));
  expect(await token.balanceOf(alice.address)).to.equal(ethers.parseEther("100"));
  await expect(ctrl.connect(alice).mint(alice.address,1n)).to.be.revertedWith("only admin");
  // cap enforced
  await expect(ctrl.connect(safe).mint(alice.address,ethers.parseEther("1000000"))).to.be.revertedWith("Max supply exceeded");
  // burn-from-any-holder capability (centralized; must be disclosed/governed)
  await ctrl.connect(safe).burn(alice.address,ethers.parseEther("40"));
  expect(await token.balanceOf(alice.address)).to.equal(ethers.parseEther("60"));
  // pause halts transfers+mint; only owner
  await token.connect(safe).pause();
  await expect(token.connect(alice).transfer(bob.address,1n)).to.be.revertedWithCustomError(token,"EnforcedPause");
  await expect(ctrl.connect(safe).mint(alice.address,1n)).to.be.revertedWithCustomError(token,"EnforcedPause");
  await token.connect(safe).unpause();
  await token.connect(alice).transfer(bob.address,ethers.parseEther("10"));
  expect(await token.balanceOf(bob.address)).to.equal(ethers.parseEther("10"));
 });
 it("rejects zero controller",async function(){
  const Token=await ethers.getContractFactory("GLX_USD_Token");
  await expect(Token.deploy(ethers.ZeroAddress)).to.be.revertedWith("Controller address cannot be zero");
 });
});
