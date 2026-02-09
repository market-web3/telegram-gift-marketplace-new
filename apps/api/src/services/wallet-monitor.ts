import { walletService } from './wallet';
import { prisma } from '@repo/db';
import TonWeb from 'tonweb';

const MONITORING_INTERVAL = parseInt(process.env.WALLET_MONITOR_INTERVAL || '30000', 10);
const DEPOSIT_WALLET_MAX_BALANCE = BigInt(50000) * BigInt(1e9);

export class WalletMonitor {
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning = false;

  async start() {
    if (this.isRunning) {
      console.log('Wallet monitor is already running');
      return;
    }

    this.isRunning = true;
    console.log('Starting wallet monitor...');

    await this.monitorWallets();

    this.intervalId = setInterval(async () => {
      await this.monitorWallets();
    }, MONITORING_INTERVAL);

    console.log(`Wallet monitor started with ${MONITORING_INTERVAL}ms interval`);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      this.isRunning = false;
      console.log('Wallet monitor stopped');
    }
  }

  private async monitorWallets() {
    try {
      await this.syncWalletBalances();
      await this.checkPendingDeposits();
      await this.checkDepositWalletBalance();
    } catch (error) {
      console.error('Error in wallet monitor:', error);
    }
  }

  private async syncWalletBalances() {
    try {
      await walletService.syncWalletBalances();
    } catch (error) {
      console.error('Error syncing wallet balances:', error);
    }
  }

  private async checkPendingDeposits() {
    try {
      const pendingDeposits = await walletService.getPendingDeposits();

      for (const deposit of pendingDeposits) {
        if (deposit.txHash) {
          const isConfirmed = await this.verifyTransaction(deposit.txHash);
          if (isConfirmed) {
            console.log(`Confirming deposit: ${deposit.id} for user ${deposit.userId}`);
            await walletService.confirmDeposit(deposit.id);
          }
        }
      }
    } catch (error) {
      console.error('Error checking pending deposits:', error);
    }
  }

  private async checkDepositWalletBalance() {
    try {
      const depositWallet = await walletService.getDepositWallet();
      if (!depositWallet) return;

      const balanceStr = depositWallet.balance.toString();
      const balanceNano = BigInt(TonWeb.utils.toNano(balanceStr));

      if (balanceNano > DEPOSIT_WALLET_MAX_BALANCE) {
        console.log(
          `⚠️ Deposit wallet balance (${balanceStr} TON) exceeds limit (50,000 TON)`
        );
        console.log('Manual transfer to withdrawal wallet is required');
        
        await this.notifyAdminAboutTransfer(depositWallet, balanceStr);
      }
    } catch (error) {
      console.error('Error checking deposit wallet balance:', error);
    }
  }

  private async verifyTransaction(txHash: string): Promise<boolean> {
    return true;
  }

  private async notifyAdminAboutTransfer(wallet: any, balance: string) {
    console.log('='.repeat(80));
    console.log('ADMIN NOTIFICATION: WALLET TRANSFER REQUIRED');
    console.log('='.repeat(80));
    console.log(`Deposit Wallet: ${wallet.address}`);
    console.log(`Current Balance: ${balance} TON`);
    console.log(`Threshold: 50,000 TON`);
    console.log('Action Required: Transfer excess funds to withdrawal wallet');
    console.log('='.repeat(80));
  }
}

export const walletMonitor = new WalletMonitor();
