import { Wallet, parseEther, formatEther } from 'ethers';
import { getProvider } from './provider.js';
import { AddressBalance } from './balance.js';

export interface TransferPlan {
  from: string;
  to: string;
  addressIndex: number;
  privateKey: string;
  balance: bigint;
  estimatedGas: bigint;
  gasPrice: bigint;
  gasCost: bigint;
  transferAmount: bigint;
  transferAmountEth: string;
  canTransfer: boolean;
  reason?: string;
}

export interface TransferResult {
  success: boolean;
  txHash?: string;
  error?: string;
  from: string;
  to: string;
  amount: string;
}

export async function estimateGasForTransfer(
  fromAddress: string,
  toAddress: string,
  amount: bigint
): Promise<bigint> {
  const provider = getProvider();

  try {
    const gasEstimate = await provider.estimateGas({
      from: fromAddress,
      to: toAddress,
      value: amount,
    });

    // Add 20% buffer for safety
    return (gasEstimate * 120n) / 100n;
  } catch (error) {
    // Use a default gas limit for simple ETH transfers (21000 is standard)
    return 25000n; // 21000 + buffer
  }
}

export async function createTransferPlan(
  addressBalance: AddressBalance,
  recipientAddress: string
): Promise<TransferPlan> {
  const provider = getProvider();
  const { address, balance } = addressBalance;

  // Get current gas price
  const feeData = await provider.getFeeData();
  const gasPrice = feeData.gasPrice || parseEther('0.000000001'); // Fallback to 1 gwei

  // Estimate gas for the transfer
  const estimatedGas = await estimateGasForTransfer(
    address.address,
    recipientAddress,
    balance
  );

  // Calculate gas cost with 10% safety buffer to account for gas price fluctuations
  const gasCost = (estimatedGas * gasPrice * 110n) / 100n;

  // Calculate transfer amount (balance - gas cost)
  const transferAmount = balance > gasCost ? balance - gasCost : 0n;

  const canTransfer = transferAmount > 0n;
  const reason = canTransfer ? undefined : 'Insufficient balance to cover gas costs';

  return {
    from: address.address,
    to: recipientAddress,
    addressIndex: address.index,
    privateKey: address.privateKey,
    balance,
    estimatedGas,
    gasPrice,
    gasCost,
    transferAmount,
    transferAmountEth: formatEther(transferAmount),
    canTransfer,
    reason,
  };
}

export async function executeTransfer(
  plan: TransferPlan
): Promise<TransferResult> {
  const provider = getProvider();
  const wallet = new Wallet('0x' + plan.privateKey, provider);

  try {
    // Get fresh gas price at execution time
    const feeData = await provider.getFeeData();
    const currentGasPrice = feeData.gasPrice || plan.gasPrice;

    const tx = await wallet.sendTransaction({
      to: plan.to,
      value: plan.transferAmount,
      gasLimit: plan.estimatedGas,
      gasPrice: currentGasPrice,
    });

    const receipt = await tx.wait();

    if (!receipt) {
      throw new Error('Transaction receipt is null');
    }

    return {
      success: true,
      txHash: receipt.hash,
      from: plan.from,
      to: plan.to,
      amount: plan.transferAmountEth,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      error: errorMessage,
      from: plan.from,
      to: plan.to,
      amount: plan.transferAmountEth,
    };
  }
}

export async function createBatchTransferPlans(
  balances: AddressBalance[],
  recipientAddress: string
): Promise<TransferPlan[]> {
  const plans = await Promise.all(
    balances.map((balance) => createTransferPlan(balance, recipientAddress))
  );

  return plans.filter((plan) => plan.canTransfer);
}
