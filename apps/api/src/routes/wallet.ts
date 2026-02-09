import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { telegramAuthMiddleware } from '../middleware/telegram-auth';
import { walletService } from '../services/wallet';
import { prisma } from '@repo/db';

const connectWalletSchema = z.object({
  walletAddress: z.string(),
});

const depositSchema = z.object({
  amount: z.string(),
  txHash: z.string().optional(),
});

const withdrawalSchema = z.object({
  amount: z.string(),
  toAddress: z.string(),
});

const confirmDepositSchema = z.object({
  transactionId: z.string(),
});

const confirmWithdrawalSchema = z.object({
  transactionId: z.string(),
  txHash: z.string(),
});

export async function walletRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', telegramAuthMiddleware);

  fastify.get('/info', async (request, reply) => {
    const depositWallet = await walletService.getDepositWallet();
    const withdrawalWallet = await walletService.getWithdrawalWallet();

    return {
      depositWallet: depositWallet ? {
        address: depositWallet.address,
        balance: depositWallet.balance.toString(),
        maxBalance: depositWallet.maxBalance?.toString(),
      } : null,
      withdrawalWallet: withdrawalWallet ? {
        address: withdrawalWallet.address,
        balance: withdrawalWallet.balance.toString(),
      } : null,
    };
  });

  fastify.post('/connect', async (request, reply) => {
    const body = connectWalletSchema.parse(request.body);
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    try {
      const updatedUser = await walletService.connectWallet(
        user.id,
        body.walletAddress
      );

      return {
        success: true,
        walletAddress: updatedUser.tonWalletAddress,
      };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.post('/disconnect', async (request, reply) => {
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    try {
      await walletService.disconnectWallet(user.id);

      return {
        success: true,
      };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.post('/deposit', async (request, reply) => {
    const body = depositSchema.parse(request.body);
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    try {
      const transaction = await walletService.processDeposit(
        user.id,
        body.amount,
        body.txHash
      );

      return {
        success: true,
        transaction,
      };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.post('/deposit/confirm', async (request, reply) => {
    const body = confirmDepositSchema.parse(request.body);

    try {
      const transaction = await walletService.confirmDeposit(body.transactionId);

      return {
        success: true,
        transaction,
      };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.post('/withdraw', async (request, reply) => {
    const body = withdrawalSchema.parse(request.body);
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    try {
      const transaction = await walletService.processWithdrawal(
        user.id,
        body.amount,
        body.toAddress
      );

      return {
        success: true,
        transaction,
      };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.post('/withdraw/confirm', async (request, reply) => {
    const body = confirmWithdrawalSchema.parse(request.body);

    try {
      const transaction = await walletService.confirmWithdrawal(
        body.transactionId,
        body.txHash
      );

      return {
        success: true,
        transaction,
      };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.get('/transactions', async (request, reply) => {
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    const transactions = await walletService.getUserWalletTransactions(user.id);

    return {
      transactions,
    };
  });

  fastify.get('/pending-deposits', async (request, reply) => {
    const deposits = await walletService.getPendingDeposits();

    return {
      deposits,
    };
  });

  fastify.get('/pending-withdrawals', async (request, reply) => {
    const withdrawals = await walletService.getPendingWithdrawals();

    return {
      withdrawals,
    };
  });
}
