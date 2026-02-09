import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { telegramAuthMiddleware } from '../middleware/telegram-auth';
import { prisma } from '@repo/db';
import { redis } from '..';

const sendGiftSchema = z.object({
  giftId: z.string(),
  recipientTelegramId: z.string(),
});

export async function userRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', telegramAuthMiddleware);

  fastify.get('/me', async (request, reply) => {
    const telegramId = request.telegramUser!.id;

    let user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
      include: {
        _count: {
          select: {
            gifts: true,
            listings: true,
          },
        },
      },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          telegramId: BigInt(telegramId),
          username: request.telegramUser!.username,
          firstName: request.telegramUser!.first_name,
          lastName: request.telegramUser!.last_name,
        },
        include: {
          _count: {
            select: {
              gifts: true,
              listings: true,
            },
          },
        },
      });
    }

    return { user };
  });

  fastify.get('/inventory', async (request, reply) => {
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    const gifts = await prisma.gift.findMany({
      where: {
        ownerId: user.id,
      },
      include: {
        listing: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return { gifts };
  });

  fastify.get('/transactions', async (request, reply) => {
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    const transactions = await prisma.transaction.findMany({
      where: {
        OR: [
          { fromUserId: user.id },
          { toUserId: user.id },
        ],
      },
      include: {
        gift: true,
        fromUser: {
          select: {
            id: true,
            username: true,
            firstName: true,
          },
        },
        toUser: {
          select: {
            id: true,
            username: true,
            firstName: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 50,
    });

    return { transactions };
  });

  fastify.get('/balance', async (request, reply) => {
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    return { 
      balance: user.balance.toString(),
    };
  });

  fastify.post('/send-gift', async (request, reply) => {
    const body = sendGiftSchema.parse(request.body);
    const telegramId = request.telegramUser!.id;

    const sender = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!sender) {
      return reply.code(404).send({ error: 'User not found' });
    }

    const recipient = await prisma.user.findUnique({
      where: { telegramId: BigInt(body.recipientTelegramId) },
    });

    if (!recipient) {
      return reply.code(404).send({ error: 'Recipient not found' });
    }

    const gift = await prisma.gift.findUnique({
      where: { id: body.giftId },
    });

    if (!gift) {
      return reply.code(404).send({ error: 'Gift not found' });
    }

    if (gift.ownerId !== sender.id) {
      return reply.code(403).send({ error: 'You do not own this gift' });
    }

    if (gift.status !== 'IN_INVENTORY') {
      return reply.code(400).send({ error: 'Gift is not available for transfer' });
    }

    try {
      await prisma.$transaction(async (tx) => {
        await tx.gift.update({
          where: { id: body.giftId },
          data: {
            ownerId: recipient.id,
          },
        });

        await tx.transaction.create({
          data: {
            fromUserId: sender.id,
            toUserId: recipient.id,
            giftId: gift.id,
            amount: 0,
            type: 'PURCHASE',
            status: 'COMPLETED',
            description: `Gift sent from ${sender.firstName} to ${recipient.firstName}`,
            completedAt: new Date(),
          },
        });
      });

      return {
        success: true,
        message: 'Gift sent successfully',
      };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  const withdrawGiftSchema = z.object({
    giftId: z.string(),
  });

  fastify.post('/withdraw-gift', async (request, reply) => {
    const body = withdrawGiftSchema.parse(request.body);
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    const gift = await prisma.gift.findUnique({
      where: { id: body.giftId },
    });

    if (!gift) {
      return reply.code(404).send({ error: 'Gift not found' });
    }

    if (gift.ownerId !== user.id) {
      return reply.code(403).send({ error: 'You do not own this gift' });
    }

    if (gift.status !== 'IN_INVENTORY') {
      return reply.code(400).send({ error: 'Gift is not available for withdrawal' });
    }

    try {
      await prisma.$transaction(async (tx) => {
        await tx.gift.update({
          where: { id: body.giftId },
          data: {
            status: 'WITHDRAWN',
          },
        });

        await tx.transaction.create({
          data: {
            fromUserId: user.id,
            giftId: gift.id,
            amount: 0,
            type: 'WITHDRAWAL',
            status: 'COMPLETED',
            description: `Gift withdrawn to Telegram: ${gift.symbol}`,
            completedAt: new Date(),
          },
        });
      });

      // Publish withdrawal event to Redis for bot to process
      await redis.publish('gift:withdrawal', JSON.stringify({
        userId: user.id,
        giftId: gift.id,
        telegramId: telegramId,
      }));

      return {
        success: true,
        message: 'Gift withdrawal initiated successfully',
        withdrawalId: gift.id,
      };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });
}
