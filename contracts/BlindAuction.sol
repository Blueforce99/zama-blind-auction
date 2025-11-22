// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import "fhevm/lib/TFHE.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract BlindAuction is Ownable {
    euint64 private highestBid;
    
    // 🟢 FIX: Use 'eaddress' instead of 'euint160'
    eaddress private highestBidder;
    
    uint256 public endTime;
    bool public isEnded;

    euint64 public revealedHighestBid;
    eaddress public revealedWinner;

    event BidPlaced(address indexed bidder);
    event AuctionEnded();

    constructor(uint256 _biddingTime) Ownable(msg.sender) {
        endTime = block.timestamp + _biddingTime;
        highestBid = TFHE.asEuint64(0);
        
        // 🟢 FIX: Use 'asEaddress' for address conversion
        highestBidder = TFHE.asEaddress(msg.sender);
    }

    function bid(einput encryptedAmount, bytes calldata inputProof) external {
        require(block.timestamp < endTime, "Auction ended");

        euint64 userBid = TFHE.asEuint64(encryptedAmount, inputProof);
        
        // 🟢 FIX: Use 'asEaddress' directly on msg.sender
        eaddress userAddress = TFHE.asEaddress(msg.sender);

        ebool isNewWinner = TFHE.gt(userBid, highestBid);
        
        highestBid = TFHE.select(isNewWinner, userBid, highestBid);
        
        // 🟢 FIX: Update logic works the same with eaddress
        highestBidder = TFHE.select(isNewWinner, userAddress, highestBidder);

        TFHE.allowThis(highestBid);
        TFHE.allowThis(highestBidder);

        emit BidPlaced(msg.sender);
    }

    function endAuction() external onlyOwner {
        require(block.timestamp >= endTime, "Auction not ended");
        require(!isEnded, "Already ended");
        isEnded = true;

        revealedHighestBid = highestBid;
        revealedWinner = highestBidder;

        TFHE.allow(revealedHighestBid, address(0));
        TFHE.allow(revealedWinner, address(0));

        emit AuctionEnded();
    }
}