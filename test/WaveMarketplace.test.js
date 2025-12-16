const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("WaveMarketplace", function () {
  let wvpToken;
  let marketplace;
  let owner;
  let pilot;
  let waver;
  let otherAccount;

  const INITIAL_SUPPLY = ethers.parseEther("1000000000"); // 1 billion tokens
  const HOURLY_RATE = ethers.parseEther("100"); // 100 WVP per hour
  const SERVICE_HOURS = 2;

  beforeEach(async function () {
    [owner, pilot, waver, otherAccount] = await ethers.getSigners();

    // Deploy WVP Token
    const WVP = await ethers.getContractFactory("WVP");
    wvpToken = await WVP.deploy(owner.address);
    await wvpToken.waitForDeployment();

    // Deploy WaveMarketplace
    const WaveMarketplace = await ethers.getContractFactory("WaveMarketplace");
    marketplace = await WaveMarketplace.deploy(
      await wvpToken.getAddress(),
      owner.address
    );
    await marketplace.waitForDeployment();

    // Transfer tokens to waver for testing
    await wvpToken.transfer(waver.address, ethers.parseEther("10000"));
    await wvpToken.transfer(pilot.address, ethers.parseEther("1000"));
  });

  describe("User Registration", function () {
    it("Should register a user as Pilot", async function () {
      await marketplace.connect(pilot).registerUser(1); // UserRole.Pilot = 1
      const user = await marketplace.getUserInfo(pilot.address);
      expect(user.isRegistered).to.be.true;
      expect(user.role).to.equal(1); // Pilot
    });

    it("Should register a user as Waver", async function () {
      await marketplace.connect(waver).registerUser(2); // UserRole.Waver = 2
      const user = await marketplace.getUserInfo(waver.address);
      expect(user.isRegistered).to.be.true;
      expect(user.role).to.equal(2); // Waver
    });

    it("Should not allow duplicate registration", async function () {
      await marketplace.connect(pilot).registerUser(1);
      await expect(
        marketplace.connect(pilot).registerUser(1)
      ).to.be.revertedWith("User already registered");
    });
  });

  describe("Wave Creation", function () {
    beforeEach(async function () {
      await marketplace.connect(pilot).registerUser(1); // Register as Pilot
    });

    it("Should create a new wave", async function () {
      await marketplace
        .connect(pilot)
        .createWave("Web Development", "Full stack web development", HOURLY_RATE);

      const waves = await marketplace.getWavesByPilot(pilot.address);
      expect(waves.length).to.equal(1);

      const wave = await marketplace.getWaveInfo(1);
      expect(wave.title).to.equal("Web Development");
      expect(wave.hourlyRate).to.equal(HOURLY_RATE);
      expect(wave.isActive).to.be.true;
    });

    it("Should not allow non-pilots to create waves", async function () {
      await marketplace.connect(waver).registerUser(2); // Register as Waver
      await expect(
        marketplace
          .connect(waver)
          .createWave("Test", "Test description", HOURLY_RATE)
      ).to.be.revertedWith("Only pilots can create waves");
    });
  });

  describe("Service Booking", function () {
    beforeEach(async function () {
      await marketplace.connect(pilot).registerUser(1);
      await marketplace.connect(waver).registerUser(2);
      await marketplace
        .connect(pilot)
        .createWave("Web Development", "Full stack web development", HOURLY_RATE);

      // Approve marketplace to spend waver's tokens
      await wvpToken
        .connect(waver)
        .approve(await marketplace.getAddress(), ethers.parseEther("10000"));
    });

    it("Should book a service", async function () {
      const totalAmount = HOURLY_RATE * BigInt(SERVICE_HOURS);
      
      await marketplace.connect(waver).bookService(1, SERVICE_HOURS);

      const booking = await marketplace.getBookingInfo(1);
      expect(booking.waver).to.equal(waver.address);
      expect(booking.pilot).to.equal(pilot.address);
      expect(booking.hours).to.equal(SERVICE_HOURS);
      expect(booking.totalAmount).to.equal(totalAmount);
      expect(booking.status).to.equal(0); // ServiceStatus.Active
    });

    it("Should transfer tokens to escrow on booking", async function () {
      const totalAmount = HOURLY_RATE * BigInt(SERVICE_HOURS);
      const waverBalanceBefore = await wvpToken.balanceOf(waver.address);

      await marketplace.connect(waver).bookService(1, SERVICE_HOURS);

      const waverBalanceAfter = await wvpToken.balanceOf(waver.address);
      const marketplaceBalance = await wvpToken.balanceOf(await marketplace.getAddress());

      expect(waverBalanceBefore - waverBalanceAfter).to.equal(totalAmount);
      expect(marketplaceBalance).to.equal(totalAmount);
    });

    it("Should not allow booking without sufficient balance", async function () {
      const poorWaver = otherAccount;
      await marketplace.connect(poorWaver).registerUser(2);
      
      await expect(
        marketplace.connect(poorWaver).bookService(1, SERVICE_HOURS)
      ).to.be.revertedWith("Insufficient WVP balance");
    });
  });

  describe("Service Execution", function () {
    beforeEach(async function () {
      await marketplace.connect(pilot).registerUser(1);
      await marketplace.connect(waver).registerUser(2);
      await marketplace
        .connect(pilot)
        .createWave("Web Development", "Full stack web development", HOURLY_RATE);

      await wvpToken
        .connect(waver)
        .approve(await marketplace.getAddress(), ethers.parseEther("10000"));
      
      await marketplace.connect(waver).bookService(1, SERVICE_HOURS);
    });

    it("Should start service", async function () {
      await marketplace.connect(pilot).startService(1);
      
      const booking = await marketplace.getBookingInfo(1);
      expect(booking.status).to.equal(1); // ServiceStatus.InProgress
      expect(booking.startTime).to.be.gt(0);
    });

    it("Should complete service and release payment", async function () {
      await marketplace.connect(pilot).startService(1);
      
      const pilotBalanceBefore = await wvpToken.balanceOf(pilot.address);
      await marketplace.connect(pilot).completeService(1);
      const pilotBalanceAfter = await wvpToken.balanceOf(pilot.address);

      const booking = await marketplace.getBookingInfo(1);
      expect(booking.status).to.equal(2); // ServiceStatus.Completed
      expect(booking.endTime).to.be.gt(0);
      
      // Pilot should receive payment (minus platform fee)
      const totalAmount = HOURLY_RATE * BigInt(SERVICE_HOURS);
      const platformFee = (totalAmount * BigInt(250)) / BigInt(10000); // 2.5%
      const expectedPilotAmount = totalAmount - platformFee;
      
      expect(pilotBalanceAfter - pilotBalanceBefore).to.equal(expectedPilotAmount);
    });

    it("Should allow cancellation by waver", async function () {
      const waverBalanceBefore = await wvpToken.balanceOf(waver.address);
      await marketplace.connect(waver).cancelService(1);
      const waverBalanceAfter = await wvpToken.balanceOf(waver.address);

      const booking = await marketplace.getBookingInfo(1);
      expect(booking.status).to.equal(3); // ServiceStatus.Cancelled
      
      // Waver should be refunded
      const totalAmount = HOURLY_RATE * BigInt(SERVICE_HOURS);
      expect(waverBalanceAfter - waverBalanceBefore).to.equal(totalAmount);
    });
  });
});

