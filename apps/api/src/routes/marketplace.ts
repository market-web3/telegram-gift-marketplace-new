import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { marketplaceService } from '../services/marketplace';
import { telegramAuthMiddleware } from '../middleware/telegram-auth';
import { prisma } from '@repo/db';

const purchaseSchema = z.object({
  listingId: z.string(),
});

const offerSchema = z.object({
  listingId: z.string(),
  amount: z.number().positive(),
});

const createListingSchema = z.object({
  giftId: z.string(),
  price: z.number().positive(),
});

const filterSchema = z.object({
  symbol: z.string().optional(),
  model: z.string().optional(),
  background: z.string().optional(),
  minPrice: z.number().optional(),
  maxPrice: z.number().optional(),
});

export async function marketplaceRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', telegramAuthMiddleware);

  fastify.get('/listings', async (request, reply) => {
    const filters = filterSchema.parse(request.query);
    const listings = await marketplaceService.getListings(filters);
    return { listings };
  });

  fastify.get('/listings/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    
    const listing = await prisma.listing.findUnique({
      where: { id },
      include: {
        gift: true,
        seller: {
          select: {
            id: true,
            username: true,
            firstName: true,
          },
        },
        offers: {
          where: {
            status: 'PENDING',
          },
          orderBy: {
            amount: 'desc',
          },
        },
      },
    });

    if (!listing) {
      return reply.code(404).send({ error: 'Listing not found' });
    }

    return { listing };
  });

  fastify.post('/listings', async (request, reply) => {
    const body = createListingSchema.parse(request.body);
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    try {
      const listing = await marketplaceService.createListing({
        giftId: body.giftId,
        sellerId: user.id,
        price: body.price,
      });

      return { listing };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.delete('/listings/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    try {
      const listing = await marketplaceService.cancelListing(id, user.id);
      return { listing };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.post('/purchase', async (request, reply) => {
    const body = purchaseSchema.parse(request.body);
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    try {
      const result = await marketplaceService.purchaseGift({
        listingId: body.listingId,
        buyerId: user.id,
      });

      return { 
        success: true,
        transaction: result.transaction,
        gift: result.gift,
      };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.post('/offers', async (request, reply) => {
    const body = offerSchema.parse(request.body);
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    try {
      const offer = await marketplaceService.createOffer({
        listingId: body.listingId,
        buyerId: user.id,
        amount: body.amount,
      });

      return { offer };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.post('/offers/:id/accept', async (request, reply) => {
    const { id } = request.params as { id: string };
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    try {
      const result = await marketplaceService.acceptOffer(id, user.id);
      return { 
        success: true,
        offer: result.offer,
      };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.post('/offers/:id/reject', async (request, reply) => {
    const { id } = request.params as { id: string };
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    try {
      const offer = await marketplaceService.rejectOffer(id, user.id);
      return { offer };
    } catch (error: any) {
      return reply.code(400).send({ error: error.message });
    }
  });

  fastify.get('/offers/received', async (request, reply) => {
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    const offers = await prisma.offer.findMany({
      where: {
        sellerId: user.id,
        status: 'PENDING',
      },
      include: {
        listing: {
          include: {
            gift: true,
          },
        },
        buyer: {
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
    });

    return { offers };
  });

  fastify.get('/offers/sent', async (request, reply) => {
    const telegramId = request.telegramUser!.id;

    const user = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    const offers = await prisma.offer.findMany({
      where: {
        buyerId: user.id,
      },
      include: {
        listing: {
          include: {
            gift: true,
          },
        },
        seller: {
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
    });

    return { offers };
  });
}
