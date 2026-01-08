import chalk from 'chalk';

export const logger = {
  info: (message: string) => {
    console.log(chalk.blue('ℹ'), message);
  },

  success: (message: string) => {
    console.log(chalk.green('✓'), message);
  },

  warning: (message: string) => {
    console.log(chalk.yellow('⚠'), message);
  },

  error: (message: string) => {
    console.log(chalk.red('✗'), message);
  },

  section: (title: string) => {
    console.log('\n' + chalk.bold.cyan('═'.repeat(60)));
    console.log(chalk.bold.cyan(title));
    console.log(chalk.bold.cyan('═'.repeat(60)));
  },

  subsection: (title: string) => {
    console.log('\n' + chalk.bold(title));
    console.log(chalk.gray('─'.repeat(60)));
  },

  address: (label: string, address: string) => {
    console.log(`${chalk.gray(label + ':')} ${chalk.cyan(address)}`);
  },

  balance: (label: string, balance: string) => {
    console.log(`${chalk.gray(label + ':')} ${chalk.green(balance + ' ETH')}`);
  },

  transfer: (from: string, to: string, amount: string) => {
    console.log(
      `${chalk.cyan(from)} ${chalk.gray('→')} ${chalk.cyan(to)} ${chalk.green(
        amount + ' ETH'
      )}`
    );
  },

  txHash: (hash: string) => {
    console.log(`${chalk.gray('Transaction:')} ${chalk.blue(hash)}`);
  },

  blank: () => {
    console.log();
  },
};
