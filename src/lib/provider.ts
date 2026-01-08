import { JsonRpcProvider } from 'ethers';
import { getAlchemyUrl, config } from '../config.js';

let providerInstance: JsonRpcProvider | null = null;

export function getProvider(): JsonRpcProvider {
  if (!providerInstance) {
    const url = getAlchemyUrl();
    providerInstance = new JsonRpcProvider(url, config.chainId, {
      staticNetwork: true,
    });
  }
  return providerInstance;
}

export async function verifyConnection(): Promise<void> {
  const provider = getProvider();
  const network = await provider.getNetwork();

  if (Number(network.chainId) !== config.chainId) {
    throw new Error(
      `Network mismatch: expected chain ID ${config.chainId}, got ${network.chainId}`
    );
  }
}
