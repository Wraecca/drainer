import { formatEther } from 'ethers';
import { getProvider } from './provider.js';
import { DerivedAddress } from './derivation.js';

export interface AddressBalance {
  address: DerivedAddress;
  balance: bigint;
  balanceEth: string;
}

export async function getBalance(address: string): Promise<bigint> {
  const provider = getProvider();
  return await provider.getBalance(address);
}

export async function checkBatchBalances(
  addresses: DerivedAddress[],
  rootAddress?: string
): Promise<AddressBalance[]> {
  const balances: AddressBalance[] = [];

  // Check balances for all addresses in parallel
  const balancePromises = addresses.map(async (addr) => {
    const balance = await getBalance(addr.address);
    return {
      address: addr,
      balance,
      balanceEth: formatEther(balance),
    };
  });

  const results = await Promise.all(balancePromises);

  // Filter only addresses with non-zero balances, excluding root address
  for (const result of results) {
    if (result.balance > 0n) {
      // Skip root address (index 0) to avoid sending to itself
      if (rootAddress && result.address.address.toLowerCase() === rootAddress.toLowerCase()) {
        continue;
      }
      balances.push(result);
    }
  }

  return balances;
}

export function getTotalBalance(balances: AddressBalance[]): {
  total: bigint;
  totalEth: string;
} {
  const total = balances.reduce((sum, b) => sum + b.balance, 0n);
  return {
    total,
    totalEth: formatEther(total),
  };
}
