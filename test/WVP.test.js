const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("WVP Token", function () {
  let wvpToken;
  let owner;
  let addr1;
  let addr2;

  const INITIAL_SUPPLY = ethers.parseEther("1000000000"); // 1 billion tokens

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();

    const WVP = await ethers.getContractFactory("WVP");
    wvpToken = await WVP.deploy(owner.address);
    await wvpToken.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await wvpToken.owner()).to.equal(owner.address);
    });

    it("Should assign the total supply of tokens to the owner", async function () {
      const ownerBalance = await wvpToken.balanceOf(owner.address);
      expect(ownerBalance).to.equal(INITIAL_SUPPLY);
    });

    it("Should have correct name and symbol", async function () {
      expect(await wvpToken.name()).to.equal("Wavepilots Token");
      expect(await wvpToken.symbol()).to.equal("WVP");
    });
  });

  describe("Transactions", function () {
    it("Should transfer tokens between accounts", async function () {
      const transferAmount = ethers.parseEther("100");
      await wvpToken.transfer(addr1.address, transferAmount);
      const addr1Balance = await wvpToken.balanceOf(addr1.address);
      expect(addr1Balance).to.equal(transferAmount);
    });

    it("Should fail if sender doesn't have enough tokens", async function () {
      const initialOwnerBalance = await wvpToken.balanceOf(owner.address);
      await expect(
        wvpToken.connect(addr1).transfer(owner.address, ethers.parseEther("1"))
      ).to.be.reverted;

      expect(await wvpToken.balanceOf(owner.address)).to.equal(initialOwnerBalance);
    });

    it("Should update balances after transfers", async function () {
      const initialOwnerBalance = await wvpToken.balanceOf(owner.address);

      await wvpToken.transfer(addr1.address, ethers.parseEther("100"));
      await wvpToken.transfer(addr2.address, ethers.parseEther("50"));

      const finalOwnerBalance = await wvpToken.balanceOf(owner.address);
      expect(finalOwnerBalance).to.equal(initialOwnerBalance - ethers.parseEther("150"));

      const addr1Balance = await wvpToken.balanceOf(addr1.address);
      expect(addr1Balance).to.equal(ethers.parseEther("100"));

      const addr2Balance = await wvpToken.balanceOf(addr2.address);
      expect(addr2Balance).to.equal(ethers.parseEther("50"));
    });
  });

  describe("Minting", function () {
    it("Should allow owner to mint tokens", async function () {
      const mintAmount = ethers.parseEther("1000");
      await wvpToken.mint(addr1.address, mintAmount);
      const addr1Balance = await wvpToken.balanceOf(addr1.address);
      expect(addr1Balance).to.equal(mintAmount);
    });

    it("Should not allow non-owner to mint tokens", async function () {
      await expect(
        wvpToken.connect(addr1).mint(addr1.address, ethers.parseEther("1000"))
      ).to.be.revertedWithCustomError(wvpToken, "OwnableUnauthorizedAccount");
    });
  });

  describe("Burning", function () {
    it("Should allow token holders to burn their tokens", async function () {
      const burnAmount = ethers.parseEther("100");
      await wvpToken.transfer(addr1.address, burnAmount);
      await wvpToken.connect(addr1).burn(burnAmount);
      const addr1Balance = await wvpToken.balanceOf(addr1.address);
      expect(addr1Balance).to.equal(0);
    });
  });
});

