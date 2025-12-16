const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);
  console.log("Account balance:", (await hre.ethers.provider.getBalance(deployer.address)).toString());

  // Deploy WVP Token
  console.log("\nDeploying WVP Token...");
  const WVP = await hre.ethers.getContractFactory("WVP");
  const wvp = await WVP.deploy(deployer.address);
  await wvp.waitForDeployment();
  const wvpAddress = await wvp.getAddress();
  console.log("WVP Token deployed to:", wvpAddress);

  // Deploy WaveMarketplace
  console.log("\nDeploying WaveMarketplace...");
  const WaveMarketplace = await hre.ethers.getContractFactory("WaveMarketplace");
  const marketplace = await WaveMarketplace.deploy(wvpAddress, deployer.address);
  await marketplace.waitForDeployment();
  const marketplaceAddress = await marketplace.getAddress();
  console.log("WaveMarketplace deployed to:", marketplaceAddress);

  console.log("\n=== Deployment Summary ===");
  console.log("WVP Token Address:", wvpAddress);
  console.log("WaveMarketplace Address:", marketplaceAddress);
  console.log("Deployer Address:", deployer.address);

  // Save deployment addresses
  const fs = require("fs");
  const deploymentInfo = {
    network: hre.network.name,
    chainId: (await hre.ethers.provider.getNetwork()).chainId,
    deployer: deployer.address,
    contracts: {
      WVP: wvpAddress,
      WaveMarketplace: marketplaceAddress,
    },
    timestamp: new Date().toISOString(),
  };

  const deploymentsDir = "./deployments";
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir);
  }

  fs.writeFileSync(
    `${deploymentsDir}/${hre.network.name}.json`,
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log("\nDeployment info saved to:", `${deploymentsDir}/${hre.network.name}.json`);

  // Verify contracts on PolygonScan (if on testnet/mainnet)
  if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
    console.log("\nWaiting for block confirmations...");
    await marketplace.deploymentTransaction().wait(5);

    console.log("\nVerifying WVP Token...");
    try {
      await hre.run("verify:verify", {
        address: wvpAddress,
        constructorArguments: [deployer.address],
      });
    } catch (error) {
      console.log("Verification failed:", error.message);
    }

    console.log("\nVerifying WaveMarketplace...");
    try {
      await hre.run("verify:verify", {
        address: marketplaceAddress,
        constructorArguments: [wvpAddress, deployer.address],
      });
    } catch (error) {
      console.log("Verification failed:", error.message);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

