import { HDKey } from '@scure/bip32';
import { mnemonicToSeedSync } from '@scure/bip39';
import { computeAddress } from 'ethers';
import { config } from '../config.js';

export interface DerivedAddress {
  index: number;
  path: string;
  address: string;
  privateKey: string;
}

export class BIP44Deriver {
  private masterKey: HDKey;
  private rootAddress: string;

  constructor(seedPhrase: string) {
    const seed = mnemonicToSeedSync(seedPhrase);
    const masterKey = HDKey.fromMasterSeed(seed);

    if (!masterKey) {
      throw new Error('Failed to create master key from seed phrase');
    }

    this.masterKey = masterKey;

    // Derive root address (m/44'/60'/0'/0/0)
    const rootKey = this.deriveKey(0);
    this.rootAddress = rootKey.address;
  }

  getRootAddress(): string {
    return this.rootAddress;
  }

  deriveKey(index: number): DerivedAddress {
    const path = `${config.bip44Path}/${index}`;
    const derived = this.masterKey.derive(path);

    if (!derived.privateKey) {
      throw new Error(`Failed to derive private key for path ${path}`);
    }

    const privateKeyHex = Buffer.from(derived.privateKey).toString('hex');
    const address = this.getAddressFromPrivateKey(privateKeyHex);

    return {
      index,
      path,
      address,
      privateKey: privateKeyHex,
    };
  }

  private getAddressFromPrivateKey(privateKeyHex: string): string {
    // Use ethers to get the address from private key
    return computeAddress('0x' + privateKeyHex);
  }

  deriveBatch(startIndex: number, count: number): DerivedAddress[] {
    const addresses: DerivedAddress[] = [];

    for (let i = 0; i < count; i++) {
      const index = startIndex + i;
      addresses.push(this.deriveKey(index));
    }

    return addresses;
  }
}
