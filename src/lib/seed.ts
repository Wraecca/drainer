import * as readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import { validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { config } from '../config.js';

export async function getSeedPhrase(): Promise<string> {
  // Check if seed phrase is in environment variable
  if (config.seedPhrase) {
    console.warn('\nWARNING: Using seed phrase from environment variable.');
    console.warn('This is not recommended for security reasons.\n');
    return config.seedPhrase;
  }

  // Interactive input
  const rl = readline.createInterface({ input, output });

  console.log('\n=== SECURITY WARNING ===');
  console.log('Please ensure you are in a secure environment.');
  console.log('Never share your seed phrase with anyone.');
  console.log('========================\n');

  const seedPhrase = await rl.question('Enter your seed phrase (12 or 24 words): ');
  rl.close();

  return seedPhrase.trim();
}

export function validateSeedPhrase(seedPhrase: string): void {
  const isValid = validateMnemonic(seedPhrase, wordlist);

  if (!isValid) {
    throw new Error('Invalid seed phrase. Please check your words and try again.');
  }

  const wordCount = seedPhrase.trim().split(/\s+/).length;
  if (wordCount !== 12 && wordCount !== 24) {
    throw new Error(`Invalid seed phrase length: expected 12 or 24 words, got ${wordCount}`);
  }
}

export async function getValidatedSeedPhrase(): Promise<string> {
  const seedPhrase = await getSeedPhrase();
  validateSeedPhrase(seedPhrase);
  return seedPhrase;
}
