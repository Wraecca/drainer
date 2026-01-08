#!/usr/bin/env node

import * as readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import { validateConfig, config } from './config.js';
import { verifyConnection } from './lib/provider.js';
import { getValidatedSeedPhrase } from './lib/seed.js';
import { BIP44Deriver } from './lib/derivation.js';
import { checkBatchBalances, getTotalBalance } from './lib/balance.js';
import { createBatchTransferPlans, executeTransfer, TransferPlan } from './lib/transfer.js';
import { logger } from './utils/logger.js';

interface BatchResult {
  batchNumber: number;
  startIndex: number;
  endIndex: number;
  fundedAddresses: number;
  totalBalance: string;
  plans: TransferPlan[];
}

async function promptConfirmation(message: string): Promise<boolean> {
  const rl = readline.createInterface({ input, output });
  const answer = await rl.question(`${message} (yes/no): `);
  rl.close();
  return answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y';
}

async function scanBatches(deriver: BIP44Deriver): Promise<BatchResult[]> {
  logger.section('SCANNING FOR FUNDED ADDRESSES');

  const allResults: BatchResult[] = [];
  let batchNumber = 0;
  let currentIndex = 0;
  let consecutiveEmptyBatches = 0;

  while (true) {
    batchNumber++;
    const startIndex = currentIndex;
    const endIndex = currentIndex + config.batchSize - 1;

    logger.subsection(`Batch ${batchNumber}: Addresses ${startIndex} - ${endIndex}`);
    logger.info(`Deriving ${config.batchSize} addresses...`);

    // Derive batch
    const addresses = deriver.deriveBatch(currentIndex, config.batchSize);

    // Print all addresses for verification
    logger.info(`Derived addresses:`);
    for (const addr of addresses) {
      logger.address(`  [${addr.index}]`, addr.address);
    }

    // Check balances
    logger.info('Checking balances...');
    const balances = await checkBatchBalances(addresses, deriver.getRootAddress());

    const fundedCount = balances.length;
    const { totalEth } = getTotalBalance(balances);

    if (fundedCount > 0) {
      logger.success(`Found ${fundedCount} funded addresses with ${totalEth} ETH total`);

      // Create transfer plans
      const plans = await createBatchTransferPlans(balances, deriver.getRootAddress());

      allResults.push({
        batchNumber,
        startIndex,
        endIndex,
        fundedAddresses: fundedCount,
        totalBalance: totalEth,
        plans,
      });

      consecutiveEmptyBatches = 0;
    } else {
      logger.info('No funded addresses in this batch');
      consecutiveEmptyBatches++;

      // Stop if we've seen one consecutive empty batch
      if (consecutiveEmptyBatches >= 1) {
        logger.info('No more funded addresses found. Stopping scan.');
        break;
      }
    }

    currentIndex += config.batchSize;
  }

  return allResults;
}

async function displayDryRunResults(results: BatchResult[], rootAddress: string): Promise<void> {
  logger.section('DRY RUN RESULTS');

  logger.address('Root Address (Recipient)', rootAddress);
  logger.blank();

  let totalTransfers = 0;
  let totalAmount = 0n;

  for (const batch of results) {
    if (batch.plans.length === 0) continue;

    logger.subsection(`Batch ${batch.batchNumber} (${batch.startIndex}-${batch.endIndex})`);

    for (const plan of batch.plans) {
      logger.transfer(plan.from, plan.to, plan.transferAmountEth);
      totalTransfers++;
      totalAmount += plan.transferAmount;
    }
  }

  logger.blank();
  logger.success(`Total transfers planned: ${totalTransfers}`);
  logger.balance('Total amount to transfer', totalAmount.toString());

  const gasCostTotal = results.reduce(
    (sum, batch) => sum + batch.plans.reduce((s, p) => s + p.gasCost, 0n),
    0n
  );
  const gasCostEth = (Number(gasCostTotal) / 1e18).toFixed(6);
  logger.warning(`Estimated total gas cost: ${gasCostEth} ETH`);
}

async function executeTransfers(results: BatchResult[]): Promise<void> {
  logger.section('EXECUTING TRANSFERS');

  let successCount = 0;
  let failureCount = 0;

  for (const batch of results) {
    if (batch.plans.length === 0) continue;

    logger.subsection(`Processing Batch ${batch.batchNumber}`);

    for (const plan of batch.plans) {
      logger.info(`Transferring ${plan.transferAmountEth} ETH from ${plan.from}...`);

      const result = await executeTransfer(plan);

      if (result.success) {
        logger.success(`Transfer successful!`);
        logger.txHash(result.txHash!);
        successCount++;
      } else {
        logger.error(`Transfer failed: ${result.error}`);
        failureCount++;
      }

      logger.blank();

      // Add a small delay between transactions to avoid nonce issues
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }

  logger.section('EXECUTION SUMMARY');
  logger.success(`Successful transfers: ${successCount}`);
  if (failureCount > 0) {
    logger.error(`Failed transfers: ${failureCount}`);
  }
}

// Global variable to store seed phrase for transfer execution
let seedPhrase: string | null = null;

async function main() {
  try {
    logger.section('BIP44 ETH DRAINER - OPTIMISM MAINNET');

    // Validate configuration
    logger.info('Validating configuration...');
    validateConfig();
    logger.success('Configuration valid');

    // Verify network connection
    logger.info('Connecting to Optimism network...');
    await verifyConnection();
    logger.success(`Connected to ${config.chainName}`);

    // Get and validate seed phrase
    seedPhrase = await getValidatedSeedPhrase();
    logger.success('Seed phrase validated');

    // Create deriver
    const deriver = new BIP44Deriver(seedPhrase);
    const rootAddress = deriver.getRootAddress();

    logger.blank();
    logger.address('Root Address (Recipient)', rootAddress);
    logger.info(`Derivation path: ${config.bip44Path}/x`);
    logger.info(`Batch size: ${config.batchSize} addresses`);

    // Scan for funded addresses
    const results = await scanBatches(deriver);

    if (results.length === 0) {
      logger.warning('No funded addresses found. Exiting.');
      return;
    }

    // Display dry run results
    await displayDryRunResults(results, rootAddress);

    // Ask for confirmation to execute
    logger.blank();
    const confirmed = await promptConfirmation(
      'Do you want to execute these transfers?'
    );

    if (!confirmed) {
      logger.warning('Transfer execution cancelled by user.');
      return;
    }

    // Execute transfers
    await executeTransfers(results);

    logger.blank();
    logger.success('All operations completed!');
  } catch (error) {
    logger.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  } finally {
    // Clear sensitive data
    seedPhrase = null;
  }
}

main();
