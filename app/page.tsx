"use client";
import { useState, useEffect } from "react";
import { BrowserProvider, Contract, ContractFactory } from "ethers";
import { init, getInstance, generateToken } from "@/utils/fhevm"; // Use alias

// 🟢 FIX: Use the alias defined in tsconfig.json
import BlindAuctionArtifact from "@artifacts/contracts/BlindAuction.sol/BlindAuction.json";

const SEPOLIA_CHAIN_ID = 11155111;

export default function BlindAuction() {
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [contractAddress, setContractAddress] = useState("");
  const [isDeploying, setIsDeploying] = useState(false);
  
  const [bidAmount, setBidAmount] = useState("");
  const [status, setStatus] = useState("Idle");
  const [winner, setWinner] = useState("???");
  const [highestBid, setHighestBid] = useState("???");

  useEffect(() => {
    init().then(() => console.log("FHEVM WASM Initialized"));
  }, []);

  const connect = async () => {
    if (!(window as any).ethereum) return alert("No Wallet found!");
    const p = new BrowserProvider((window as any).ethereum);
    
    const network = await p.getNetwork();
    if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
      try {
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0xAA36A7' }], // Sepolia
        });
      } catch (e) {
        alert("Please switch to Sepolia Testnet manually.");
        return;
      }
    }

    await p.send("eth_requestAccounts", []);
    const s = await p.getSigner();
    setProvider(p);
    setSigner(s);
    setStatus("Connected");
  };

  const deployContract = async () => {
    if (!signer) return;
    setIsDeploying(true);
    setStatus("Deploying to Sepolia... Please sign in wallet.");

    try {
      const factory = new ContractFactory(
        BlindAuctionArtifact.abi,
        BlindAuctionArtifact.bytecode,
        signer
      );

      // Deploy with 600 seconds (10 minutes) duration
      const contract = await factory.deploy(600); 
      await contract.waitForDeployment();
      
      const address = await contract.getAddress();
      setContractAddress(address);
      setStatus(`Deployed at: ${address}`);
    } catch (e: any) {
      console.error(e);
      setStatus("Deployment Failed: " + e.message);
    } finally {
      setIsDeploying(false);
    }
  };

  const placeEncryptedBid = async () => {
    if (!provider || !signer || !contractAddress) return;
    setStatus("Encrypting...");

    try {
      const instance = await getInstance(provider, contractAddress);
      const { publicKey, signature } = await generateToken(instance, contractAddress, provider);

      const amount = Number(bidAmount);
      const encrypted = instance.encrypt64(amount);

      const contract = new Contract(contractAddress, BlindAuctionArtifact.abi, signer);
      setStatus("Sending Tx...");
      
      const tx = await contract.bid(encrypted.handles[0], encrypted.inputProof);
      await tx.wait();
      
      setStatus("Bid Placed! 🚀");
    } catch (e: any) {
      console.error(e);
      setStatus("Error: " + (e.reason || e.message));
    }
  };

  const reveal = async () => {
    if (!provider || !signer || !contractAddress) return;
    setStatus("Checking Status...");
    const contract = new Contract(contractAddress, BlindAuctionArtifact.abi, signer);

    try {
      const ended = await contract.isEnded();
      if (!ended) {
        setStatus("Ending Auction on-chain...");
        const tx = await contract.endAuction();
        await tx.wait();
      }

      setStatus("Decrypting...");
      const winnerHandle = await contract.revealedWinner();
      const bidHandle = await contract.revealedHighestBid();

      const instance = await getInstance(provider, contractAddress);
      const { publicKey, signature } = await generateToken(instance, contractAddress, provider);

      const winnerDecrypted = instance.reencrypt(
        winnerHandle, publicKey, signature, contractAddress, signer.address
      );
      const bidDecrypted = instance.reencrypt(
        bidHandle, publicKey, signature, contractAddress, signer.address
      );

      const winnerAddress = "0x" + winnerDecrypted.toString(16).padStart(40, '0');
      setWinner(winnerAddress);
      setHighestBid(bidDecrypted.toString());
      setStatus("Winner Revealed!");
    } catch (e: any) {
      console.error(e);
      setStatus("Reveal Error: " + e.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white p-10 font-mono flex flex-col items-center">
      <h1 className="text-4xl mb-8 text-blue-400 font-bold">🌊 Zama Sepolia Auction</h1>
      
      {!signer ? (
        <button onClick={connect} className="bg-blue-600 px-6 py-3 rounded-lg text-lg hover:bg-blue-500 transition">
          Connect Wallet
        </button>
      ) : (
        <div className="space-y-6 w-full max-w-md">
          
          {!contractAddress && (
            <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg text-center">
                <h2 className="text-xl mb-4 text-purple-400">Admin Setup</h2>
                <button 
                    onClick={deployContract} 
                    disabled={isDeploying}
                    className="bg-purple-600 hover:bg-purple-500 px-6 py-2 rounded font-bold w-full"
                >
                    {isDeploying ? "Deploying..." : "Deploy New Auction 🚀"}
                </button>
            </div>
          )}

          {contractAddress && (
            <>
              <div className="bg-slate-800 p-4 rounded text-xs break-all text-center border border-green-900 text-green-400">
                Contract: {contractAddress}
              </div>

              <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
                <h2 className="text-xl mb-4 font-semibold">Place Blind Bid</h2>
                <input
                  type="number"
                  value={bidAmount}
                  onChange={(e) => setBidAmount(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-600 p-3 rounded mb-4 text-white"
                  placeholder="Amount (e.g., 100)"
                />
                <button onClick={placeEncryptedBid} className="w-full bg-emerald-600 hover:bg-emerald-500 py-3 rounded font-bold">
                  Encrypt & Bid 🔒
                </button>
              </div>

              <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 opacity-90 shadow-lg">
                <h2 className="text-xl mb-4 font-semibold border-b border-slate-700 pb-2">Admin / Reveal</h2>
                <button onClick={reveal} className="bg-red-600 hover:bg-red-500 w-full py-2 rounded text-sm font-bold transition mb-4">
                  End Auction & Reveal Winner
                </button>
                <div className="space-y-2 bg-slate-900 p-4 rounded text-sm">
                  <p className="flex justify-between"><span>Winner:</span> <span className="text-yellow-400 font-mono">{winner.slice(0, 6)}...{winner.slice(-4)}</span></p>
                  <p className="flex justify-between"><span>Winning Bid:</span> <span className="text-yellow-400 font-mono">{highestBid}</span></p>
                </div>
              </div>
            </>
          )}

          <p className="text-slate-500 text-center text-sm mt-4 border-t border-slate-800 pt-4">Status: {status}</p>
        </div>
      )}
    </div>
  );
}