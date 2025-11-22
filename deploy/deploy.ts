import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with the account:", deployer.address);

  // Deploy Auction with a 10-minute (600 seconds) window
  const auctionFactory = await ethers.getContractFactory("BlindAuction");
  const auction = await auctionFactory.deploy(600); 

  await auction.waitForDeployment();

  const address = await auction.getAddress();
  console.log(`BlindAuction deployed to: ${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});