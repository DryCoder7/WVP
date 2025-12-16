const hre = require("hardhat");
const fs = require("fs");

/**
 * Example interaction script for WaveMarketplace
 * This demonstrates how to interact with the deployed contracts
 */
async function main() {
  // Load deployment info
  const network = hre.network.name;
  const deploymentFile = `./deployments/${network}.json`;
  
  if (!fs.existsSync(deploymentFile)) {
    console.error(`Deployment file not found for network: ${network}`);
    console.error("Please deploy contracts first using: npm run deploy:local");
    return;
  }

  const deploymentInfo = JSON.parse(fs.readFileSync(deploymentFile, "utf8"));
  const [owner, pilot, waver] = await hre.ethers.getSigners();

  console.log("=== WaveMarketplace Interaction Demo ===\n");
  console.log("Network:", network);
  console.log("WVP Token:", deploymentInfo.contracts.WVP);
  console.log("Marketplace:", deploymentInfo.contracts.WaveMarketplace);
  console.log("\nAccounts:");
  console.log("Owner:", owner.address);
  console.log("Pilot:", pilot.address);
  console.log("Waver:", waver.address);

  // Get contract instances
  const WVP = await hre.ethers.getContractFactory("WVP");
  const wvpToken = WVP.attach(deploymentInfo.contracts.WVP);

  const WaveMarketplace = await hre.ethers.getContractFactory("WaveMarketplace");
  const marketplace = WaveMarketplace.attach(deploymentInfo.contracts.WaveMarketplace);

  // Example 1: Register users
  console.log("\n=== Step 1: Register Users ===");
  try {
    const pilotTx = await marketplace.connect(pilot).registerUser(1); // Pilot
    await pilotTx.wait();
    console.log("✓ Pilot registered");

    const waverTx = await marketplace.connect(waver).registerUser(2); // Waver
    await waverTx.wait();
    console.log("✓ Waver registered");
  } catch (error) {
    console.log("Users may already be registered:", error.message);
  }

  // Example 2: Create a Wave
  console.log("\n=== Step 2: Create Wave ===");
  try {
    const createWaveTx = await marketplace
      .connect(pilot)
      .createWave(
        "Web Development Service",
        "Professional full-stack web development services",
        hre.ethers.parseEther("100") // 100 WVP per hour
      );
    await createWaveTx.wait();
    console.log("✓ Wave created");

    const waves = await marketplace.getWavesByPilot(pilot.address);
    console.log("Pilot's waves:", waves.map(w => w.toString()));
  } catch (error) {
    console.log("Error creating wave:", error.message);
  }

  // Example 3: Get active waves
  console.log("\n=== Step 3: Get Active Waves ===");
  try {
    const activeWaves = await marketplace.getActiveWaves();
    console.log("Active waves:", activeWaves.map(w => w.toString()));

    if (activeWaves.length > 0) {
      const waveId = activeWaves[0];
      const wave = await marketplace.getWaveInfo(waveId);
      console.log(`Wave ${waveId}:`, {
        title: wave.title,
        pilot: wave.pilot,
        hourlyRate: hre.ethers.formatEther(wave.hourlyRate) + " WVP",
        isActive: wave.isActive,
      });
    }
  } catch (error) {
    console.log("Error getting waves:", error.message);
  }

  // Example 4: Book a service (if waver has tokens)
  console.log("\n=== Step 4: Book Service ===");
  try {
    const waverBalance = await wvpToken.balanceOf(waver.address);
    console.log("Waver balance:", hre.ethers.formatEther(waverBalance), "WVP");

    if (waverBalance >= hre.ethers.parseEther("200")) {
      // Approve marketplace to spend tokens
      const approveTx = await wvpToken
        .connect(waver)
        .approve(deploymentInfo.contracts.WaveMarketplace, hre.ethers.parseEther("10000"));
      await approveTx.wait();
      console.log("✓ Tokens approved");

      // Book service for 2 hours
      const bookTx = await marketplace.connect(waver).bookService(1, 2);
      await bookTx.wait();
      console.log("✓ Service booked");

      const booking = await marketplace.getBookingInfo(1);
      console.log("Booking details:", {
        bookingId: booking.bookingId.toString(),
        waveId: booking.waveId.toString(),
        waver: booking.waver,
        pilot: booking.pilot,
        hours: booking.hours.toString(),
        totalAmount: hre.ethers.formatEther(booking.totalAmount) + " WVP",
        status: booking.status,
      });
    } else {
      console.log("⚠ Waver needs more tokens to book a service");
      console.log("Transfer some WVP tokens to waver address:", waver.address);
    }
  } catch (error) {
    console.log("Error booking service:", error.message);
  }

  // Example 5: Start and complete service
  console.log("\n=== Step 5: Service Execution ===");
  try {
    const booking = await marketplace.getBookingInfo(1);
    if (booking.status === 0) { // Active
      const startTx = await marketplace.connect(pilot).startService(1);
      await startTx.wait();
      console.log("✓ Service started");

      // In a real scenario, you would wait for the service to complete
      // For demo purposes, we'll complete it immediately
      const completeTx = await marketplace.connect(pilot).completeService(1);
      await completeTx.wait();
      console.log("✓ Service completed");

      const completedBooking = await marketplace.getBookingInfo(1);
      console.log("Final status:", completedBooking.status); // 2 = Completed
    }
  } catch (error) {
    console.log("Error executing service:", error.message);
  }

  // Example 6: Get user info
  console.log("\n=== Step 6: User Information ===");
  try {
    const pilotInfo = await marketplace.getUserInfo(pilot.address);
    const waverInfo = await marketplace.getUserInfo(waver.address);

    console.log("Pilot info:", {
      role: pilotInfo.role === 1 ? "Pilot" : "Unknown",
      totalServicesCompleted: pilotInfo.totalServicesCompleted.toString(),
      totalEarnings: hre.ethers.formatEther(pilotInfo.totalEarnings) + " WVP",
    });

    console.log("Waver info:", {
      role: waverInfo.role === 2 ? "Waver" : "Unknown",
      totalServicesCompleted: waverInfo.totalServicesCompleted.toString(),
      totalSpent: hre.ethers.formatEther(waverInfo.totalSpent) + " WVP",
    });
  } catch (error) {
    console.log("Error getting user info:", error.message);
  }

  console.log("\n=== Demo Complete ===");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

