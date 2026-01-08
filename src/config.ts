import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Optimism Mainnet configuration
  chainId: 10,
  chainName: 'Optimism Mainnet',

  // Alchemy RPC URL
  alchemyApiKey: process.env.ALCHEMY_API_KEY || '',

  // BIP44 derivation path for Ethereum (m/44'/60'/0'/0/x)
  bip44Path: "m/44'/60'/0'/0",

  // Batch size for address derivation
  batchSize: 100,

  // Optional seed phrase from environment (not recommended)
  seedPhrase: process.env.SEED_PHRASE || '',
} as const;

export function validateConfig(): void {
  if (!config.alchemyApiKey) {
    throw new Error('ALCHEMY_API_KEY is required. Please set it in your .env file.');
  }
}

export function getAlchemyUrl(): string {
  return `https://opt-mainnet.g.alchemy.com/v2/${config.alchemyApiKey}`;
}
