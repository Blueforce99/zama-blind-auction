import { BrowserProvider } from "ethers";
// 🔴 REMOVED: import { initFhevm, createInstance } from "fhevmjs"; 

// We use 'any' for the instance to avoid TypeScript import errors during build
let instance: any = null;

export const init = async () => {
  // 🟢 NEW: Dynamically import the library only when needed
  const { initFhevm } = await import("fhevmjs");
  await initFhevm();
};

export const getInstance = async (provider: BrowserProvider, contractAddress: string) => {
  if (instance) return instance;

  const network = await provider.getNetwork();
  const chainId = Number(network.chainId);

  // 🟢 NEW: Dynamically import for instance creation
  const { createInstance } = await import("fhevmjs");
  
  instance = await createInstance({ 
    chainId, 
    publicKey: await getPublicKey(provider, contractAddress) 
  });
  return instance;
};

async function getPublicKey(provider: BrowserProvider, contractAddress: string): Promise<string | undefined> {
    return undefined; 
}

export const generateToken = async (instance: any, contractAddress: string, provider: BrowserProvider) => {
    const { publicKey, signature } = await instance.generateToken({
        verifyingContract: contractAddress,
    });
    return { publicKey, signature };
};