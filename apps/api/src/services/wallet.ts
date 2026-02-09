import { prisma } from '@repo/db';
import TonWeb from 'tonweb';
import { Address } from '@ton/core';

const DEPOSIT_WALLET_ADDRESS = process.env.DEPOSIT_WALLET_ADDRESS!;
const WITHDRAWAL_WALLET_ADDRESS = process.env.WITHDRAWAL_WALLET_ADDRESS!;
const DEPOSIT_WALLET_MAX_BALANCE = BigInt(50000) * BigInt(1e9);

const tonweb = new TonWeb(
  new TonWeb.HttpProvider(
    process.env.TON_API_ENDPOINT || 'https://toncenter.com/api/v2/jsonRPC',
    { apiKey: process.env.TON_API_KEY }
  )
);

interface WalletBalance {
  balance: string;
  walletType: 'DEPOSIT' | 'WITHDRAWAL';
}

export class WalletService {
  async getDepositWallet() {
    let wallet = await prisma.highLoadWallet.findFirst({
      where: {
        type: 'DEPOSIT',
        isActive: true,
      },
    });

    if (!wallet && DEPOSIT_WALLET_ADDRESS) {
      wallet = await prisma.highLoadWallet.create({
        data: {
          address: DEPOSIT_WALLET_ADDRESS,
          type: 'DEPOSIT',
          maxBalance: DEPOSIT_WALLET_MAX_BALANCE.toString(),
          isActive: true,
        },
      });
    }

    return wallet;
  }

  async getWithdrawalWallet() {
    let wallet = await prisma.highLoadWallet.findFirst({
      where: {
        type: 'WITHDRAWAL',
        isActive: true,
      },
    });

    if (!wallet && WITHDRAWAL_WALLET_ADDRESS) {
      wallet = await prisma.highLoadWallet.create({
        data: {
          address: WITHDRAWAL_WALLET_ADDRESS,
          type: 'WITHDRAWAL',
          isActive: true,
        },
      });
    }

    return wallet;
  }

  async getWalletBalance(address: string): Promise<string> {
    try {
      const balance = await tonweb.getBalance(address);
      return TonWeb.utils.fromNano(balance);
    } catch (error) {
      console.error('Error fetching wallet balance:', error);
      return '0';
    }
  }

  async syncWalletBalances() {
    const depositWallet = await this.getDepositWallet();
    const withdrawalWallet = await this.getWithdrawalWallet();

    if (depositWallet) {
      const balance = await this.getWalletBalance(depositWallet.address);
      await prisma.highLoadWallet.update({
        where: { id: depositWallet.id },
        data: {
          balance,
          lastSyncedAt: new Date(),
        },
      });

      const balanceNano = BigInt(TonWeb.utils.toNano(balance));
      if (balanceNano > DEPOSIT_WALLET_MAX_BALANCE) {
        await this.transferToWithdrawalWallet();
      }
    }

    if (withdrawalWallet) {
      const balance = await this.getWalletBalance(withdrawalWallet.address);
      await prisma.highLoadWallet.update({
        where: { id: withdrawalWallet.id },
        data: {
          balance,
          lastSyncedAt: new Date(),
        },
      });
    }
  }

  async transferToWithdrawalWallet() {
    console.log('Deposit wallet exceeded 50,000 TON - transfer required to withdrawal wallet');
  }

  async connectWallet(userId: string, walletAddress: string) {
    try {
      Address.parse(walletAddress);
    } catch (error) {
      throw new Error('Invalid TON wallet address');
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        tonWalletAddress: walletAddress,
      },
    });

    return user;
  }

  async disconnectWallet(userId: string) {
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        tonWalletAddress: null,
      },
    });

    return user;
  }

  async processDeposit(userId: string, amount: string, txHash?: string) {
    const depositWallet = await this.getDepositWallet();
    if (!depositWallet) {
      throw new Error('Deposit wallet not configured');
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    const walletTransaction = await prisma.walletTransaction.create({
      data: {
        userId,
        walletId: depositWallet.id,
        walletType: 'DEPOSIT',
        amount,
        txHash,
        type: 'DEPOSIT',
        status: 'PENDING',
        toAddress: depositWallet.address,
        fromAddress: user.tonWalletAddress || undefined,
      },
    });

    return walletTransaction;
  }

  async confirmDeposit(transactionId: string) {
    const walletTx = await prisma.walletTransaction.findUnique({
      where: { id: transactionId },
      include: { user: true },
    });

    if (!walletTx) {
      throw new Error('Transaction not found');
    }

    if (walletTx.status === 'COMPLETED') {
      throw new Error('Transaction already completed');
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: walletTx.userId },
        data: {
          balance: {
            increment: walletTx.amount,
          },
        },
      });

      const updatedWalletTx = await tx.walletTransaction.update({
        where: { id: transactionId },
        data: {
          status: 'COMPLETED',
          processedAt: new Date(),
          confirmedAt: new Date(),
        },
      });

      await tx.transaction.create({
        data: {
          toUserId: walletTx.userId,
          amount: walletTx.amount,
          type: 'DEPOSIT',
          status: 'COMPLETED',
          description: `Wallet deposit: ${walletTx.amount} TON`,
          completedAt: new Date(),
        },
      });

      return updatedWalletTx;
    });

    return result;
  }

  async processWithdrawal(userId: string, amount: string, toAddress: string) {
    const withdrawalWallet = await this.getWithdrawalWallet();
    if (!withdrawalWallet) {
      throw new Error('Withdrawal wallet not configured');
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    const amountDecimal = parseFloat(amount);
    const userBalance = parseFloat(user.balance.toString());

    if (userBalance < amountDecimal) {
      throw new Error('Insufficient balance');
    }

    try {
      Address.parse(toAddress);
    } catch (error) {
      throw new Error('Invalid withdrawal address');
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          balance: {
            decrement: amount,
          },
        },
      });

      const walletTransaction = await tx.walletTransaction.create({
        data: {
          userId,
          walletId: withdrawalWallet.id,
          walletType: 'WITHDRAWAL',
          amount,
          type: 'WITHDRAWAL',
          status: 'PENDING',
          fromAddress: withdrawalWallet.address,
          toAddress,
        },
      });

      await tx.transaction.create({
        data: {
          fromUserId: userId,
          amount,
          type: 'WITHDRAWAL',
          status: 'PENDING',
          description: `Withdrawal request: ${amount} TON to ${toAddress}`,
        },
      });

      return walletTransaction;
    });

    return result;
  }

  async confirmWithdrawal(transactionId: string, txHash: string) {
    const walletTx = await prisma.walletTransaction.update({
      where: { id: transactionId },
      data: {
        status: 'COMPLETED',
        txHash,
        processedAt: new Date(),
        confirmedAt: new Date(),
      },
    });

    return walletTx;
  }

  async getPendingDeposits() {
    return prisma.walletTransaction.findMany({
      where: {
        type: 'DEPOSIT',
        status: { in: ['PENDING', 'PROCESSING'] },
      },
      include: {
        user: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async getPendingWithdrawals() {
    return prisma.walletTransaction.findMany({
      where: {
        type: 'WITHDRAWAL',
        status: { in: ['PENDING', 'PROCESSING'] },
      },
      include: {
        user: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async getUserWalletTransactions(userId: string, limit = 50) {
    return prisma.walletTransaction.findMany({
      where: { userId },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
    });
  }
}

export const walletService = new WalletService();
