import { prisma, Prisma } from '@repo/db';
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

export interface PurchaseGiftInput {
  listingId: string;
  buyerId: string;
}

export interface CreateOfferInput {
  listingId: string;
  buyerId: string;
  amount: number;
}

export interface CreateListingInput {
  giftId: string;
  sellerId: string;
  price: number;
}

export class MarketplaceService {
  async purchaseGift(input: PurchaseGiftInput) {
    const lockKey = `lock:listing:${input.listingId}`;
    const lockValue = Date.now().toString();
    const lockTTL = 30;

    const acquired = await redis.set(lockKey, lockValue, 'EX', lockTTL, 'NX');
    if (!acquired) {
      throw new Error('Another transaction is in progress for this listing');
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const listing = await tx.listing.findUnique({
            where: { id: input.listingId },
            include: {
              gift: true,
              seller: true,
            },
          });

          if (!listing) {
            throw new Error('Listing not found');
          }

          if (listing.status !== 'ACTIVE') {
            throw new Error('Listing is not active');
          }

          if (listing.sellerId === input.buyerId) {
            throw new Error('Cannot buy your own listing');
          }

          const buyer = await tx.user.findUnique({
            where: { id: input.buyerId },
          });

          if (!buyer) {
            throw new Error('Buyer not found');
          }

          if (buyer.balance < listing.price) {
            throw new Error('Insufficient balance');
          }

          await tx.user.update({
            where: { id: input.buyerId },
            data: {
              balance: {
                decrement: listing.price,
              },
            },
          });

          await tx.user.update({
            where: { id: listing.sellerId },
            data: {
              balance: {
                increment: listing.price,
              },
            },
          });

          await tx.gift.update({
            where: { id: listing.giftId },
            data: {
              ownerId: input.buyerId,
              status: 'IN_INVENTORY',
            },
          });

          await tx.listing.update({
            where: { id: input.listingId },
            data: {
              status: 'SOLD',
              soldAt: new Date(),
            },
          });

          const transaction = await tx.transaction.create({
            data: {
              fromUserId: input.buyerId,
              toUserId: listing.sellerId,
              giftId: listing.giftId,
              listingId: input.listingId,
              amount: listing.price,
              type: 'PURCHASE',
              status: 'COMPLETED',
              description: `Purchase of gift ${listing.gift.symbol}`,
              completedAt: new Date(),
            },
          });

          await tx.transaction.create({
            data: {
              fromUserId: listing.sellerId,
              toUserId: listing.sellerId,
              giftId: listing.giftId,
              listingId: input.listingId,
              amount: listing.price,
              type: 'SALE',
              status: 'COMPLETED',
              description: `Sale of gift ${listing.gift.symbol}`,
              completedAt: new Date(),
            },
          });

          return {
            transaction,
            listing,
            gift: listing.gift,
          };
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5000,
          timeout: 10000,
        }
      );

      await redis.publish('purchase:completed', JSON.stringify({
        buyerId: input.buyerId,
        sellerId: result.listing.sellerId,
        listingId: input.listingId,
        amount: result.listing.price.toString(),
      }));

      return result;
    } finally {
      const currentValue = await redis.get(lockKey);
      if (currentValue === lockValue) {
        await redis.del(lockKey);
      }
    }
  }

  async createOffer(input: CreateOfferInput) {
    return await prisma.$transaction(async (tx) => {
      const listing = await tx.listing.findUnique({
        where: { id: input.listingId },
        include: {
          seller: true,
        },
      });

      if (!listing) {
        throw new Error('Listing not found');
      }

      if (listing.status !== 'ACTIVE') {
        throw new Error('Listing is not active');
      }

      if (listing.sellerId === input.buyerId) {
        throw new Error('Cannot make offer on your own listing');
      }

      const buyer = await tx.user.findUnique({
        where: { id: input.buyerId },
      });

      if (!buyer) {
        throw new Error('Buyer not found');
      }

      if (parseFloat(buyer.balance.toString()) < parseFloat(input.amount.toString())) {
        throw new Error('Insufficient balance');
      }

      const existingOffer = await tx.offer.findFirst({
        where: {
          listingId: input.listingId,
          buyerId: input.buyerId,
          status: 'PENDING',
        },
      });

      if (existingOffer) {
        throw new Error('You already have a pending offer on this listing');
      }

      await tx.user.update({
        where: { id: input.buyerId },
        data: {
          balance: {
            decrement: input.amount,
          },
        },
      });

      const offer = await tx.offer.create({
        data: {
          listingId: input.listingId,
          buyerId: input.buyerId,
          sellerId: listing.sellerId,
          amount: input.amount,
          status: 'PENDING',
        },
      });

      await tx.transaction.create({
        data: {
          fromUserId: input.buyerId,
          amount: input.amount,
          type: 'OFFER_PAYMENT',
          status: 'COMPLETED',
          description: `Offer payment for listing ${input.listingId}`,
          completedAt: new Date(),
        },
      });

      return offer;
    });
  }

  async acceptOffer(offerId: string, sellerId: string) {
    const lockKey = `lock:offer:${offerId}`;
    const lockValue = Date.now().toString();
    const lockTTL = 30;

    const acquired = await redis.set(lockKey, lockValue, 'EX', lockTTL, 'NX');
    if (!acquired) {
      throw new Error('Another transaction is in progress for this offer');
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const offer = await tx.offer.findUnique({
            where: { id: offerId },
            include: {
              listing: {
                include: {
                  gift: true,
                },
              },
              buyer: true,
            },
          });

          if (!offer) {
            throw new Error('Offer not found');
          }

          if (offer.sellerId !== sellerId) {
            throw new Error('Unauthorized');
          }

          if (offer.status !== 'PENDING') {
            throw new Error('Offer is not pending');
          }

          if (offer.listing.status !== 'ACTIVE') {
            throw new Error('Listing is no longer active');
          }

          await tx.user.update({
            where: { id: sellerId },
            data: {
              balance: {
                increment: offer.amount,
              },
            },
          });

          await tx.gift.update({
            where: { id: offer.listing.giftId },
            data: {
              ownerId: offer.buyerId,
              status: 'IN_INVENTORY',
            },
          });

          await tx.listing.update({
            where: { id: offer.listingId },
            data: {
              status: 'SOLD',
              soldAt: new Date(),
            },
          });

          await tx.offer.update({
            where: { id: offerId },
            data: {
              status: 'ACCEPTED',
              respondedAt: new Date(),
            },
          });

          const otherOffers = await tx.offer.findMany({
            where: {
              listingId: offer.listingId,
              id: { not: offerId },
              status: 'PENDING',
            },
          });

          for (const otherOffer of otherOffers) {
            await tx.user.update({
              where: { id: otherOffer.buyerId },
              data: {
                balance: {
                  increment: otherOffer.amount,
                },
              },
            });

            await tx.offer.update({
              where: { id: otherOffer.id },
              data: {
                status: 'REJECTED',
                respondedAt: new Date(),
              },
            });

            await tx.transaction.create({
              data: {
                toUserId: otherOffer.buyerId,
                amount: otherOffer.amount,
                type: 'OFFER_REFUND',
                status: 'COMPLETED',
                description: `Refund for rejected offer`,
                completedAt: new Date(),
              },
            });
          }

          await tx.transaction.create({
            data: {
              fromUserId: offer.buyerId,
              toUserId: sellerId,
              giftId: offer.listing.giftId,
              listingId: offer.listingId,
              amount: offer.amount,
              type: 'PURCHASE',
              status: 'COMPLETED',
              description: `Purchase via accepted offer`,
              completedAt: new Date(),
            },
          });

          return {
            offer,
            listing: offer.listing,
          };
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5000,
          timeout: 10000,
        }
      );

      return result;
    } finally {
      const currentValue = await redis.get(lockKey);
      if (currentValue === lockValue) {
        await redis.del(lockKey);
      }
    }
  }

  async rejectOffer(offerId: string, sellerId: string) {
    return await prisma.$transaction(async (tx) => {
      const offer = await tx.offer.findUnique({
        where: { id: offerId },
        include: {
          buyer: true,
        },
      });

      if (!offer) {
        throw new Error('Offer not found');
      }

      if (offer.sellerId !== sellerId) {
        throw new Error('Unauthorized');
      }

      if (offer.status !== 'PENDING') {
        throw new Error('Offer is not pending');
      }

      await tx.user.update({
        where: { id: offer.buyerId },
        data: {
          balance: {
            increment: offer.amount,
          },
        },
      });

      await tx.offer.update({
        where: { id: offerId },
        data: {
          status: 'REJECTED',
          respondedAt: new Date(),
        },
      });

      await tx.transaction.create({
        data: {
          toUserId: offer.buyerId,
          amount: offer.amount,
          type: 'OFFER_REFUND',
          status: 'COMPLETED',
          description: `Refund for rejected offer`,
          completedAt: new Date(),
        },
      });

      return offer;
    });
  }

  async createListing(input: CreateListingInput) {
    return await prisma.$transaction(async (tx) => {
      const gift = await tx.gift.findUnique({
        where: { id: input.giftId },
      });

      if (!gift) {
        throw new Error('Gift not found');
      }

      if (gift.ownerId !== input.sellerId) {
        throw new Error('Unauthorized');
      }

      if (gift.status !== 'IN_INVENTORY') {
        throw new Error('Gift is not in inventory');
      }

      await tx.gift.update({
        where: { id: input.giftId },
        data: {
          status: 'LISTED',
        },
      });

      const listing = await tx.listing.create({
        data: {
          giftId: input.giftId,
          sellerId: input.sellerId,
          price: input.price,
          status: 'ACTIVE',
        },
        include: {
          gift: true,
        },
      });

      return listing;
    });
  }

  async cancelListing(listingId: string, sellerId: string) {
    return await prisma.$transaction(async (tx) => {
      const listing = await tx.listing.findUnique({
        where: { id: listingId },
        include: {
          offers: {
            where: { status: 'PENDING' },
          },
        },
      });

      if (!listing) {
        throw new Error('Listing not found');
      }

      if (listing.sellerId !== sellerId) {
        throw new Error('Unauthorized');
      }

      if (listing.status !== 'ACTIVE') {
        throw new Error('Listing is not active');
      }

      for (const offer of listing.offers) {
        await tx.user.update({
          where: { id: offer.buyerId },
          data: {
            balance: {
              increment: offer.amount,
            },
          },
        });

        await tx.offer.update({
          where: { id: offer.id },
          data: {
            status: 'CANCELLED',
            respondedAt: new Date(),
          },
        });

        await tx.transaction.create({
          data: {
            toUserId: offer.buyerId,
            amount: offer.amount,
            type: 'OFFER_REFUND',
            status: 'COMPLETED',
            description: `Refund due to listing cancellation`,
            completedAt: new Date(),
          },
        });
      }

      await tx.gift.update({
        where: { id: listing.giftId },
        data: {
          status: 'IN_INVENTORY',
        },
      });

      await tx.listing.update({
        where: { id: listingId },
        data: {
          status: 'CANCELLED',
        },
      });

      return listing;
    });
  }

  async getListings(filters?: {
    symbol?: string;
    model?: string;
    background?: string;
    minPrice?: number;
    maxPrice?: number;
    status?: string;
  }) {
    const where: any = {
      status: filters?.status || 'ACTIVE',
    };

    if (filters?.minPrice !== undefined || filters?.maxPrice !== undefined) {
      where.price = {};
      if (filters.minPrice !== undefined) {
        where.price.gte = filters.minPrice;
      }
      if (filters.maxPrice !== undefined) {
        where.price.lte = filters.maxPrice;
      }
    }

    const giftWhere: any = {};
    if (filters?.symbol) {
      giftWhere.symbol = filters.symbol;
    }
    if (filters?.model) {
      giftWhere.model = filters.model;
    }
    if (filters?.background) {
      giftWhere.background = filters.background;
    }

    if (Object.keys(giftWhere).length > 0) {
      where.gift = giftWhere;
    }

    return await prisma.listing.findMany({
      where,
      include: {
        gift: true,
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
  }
}

export const marketplaceService = new MarketplaceService();
