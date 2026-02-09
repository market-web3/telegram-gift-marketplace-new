import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const user1 = await prisma.user.create({
    data: {
      telegramId: BigInt(123456789),
      username: 'demo_user',
      firstName: 'Demo',
      lastName: 'User',
      balance: 1000,
    },
  });

  const user2 = await prisma.user.create({
    data: {
      telegramId: BigInt(987654321),
      username: 'test_seller',
      firstName: 'Test',
      lastName: 'Seller',
      balance: 500,
    },
  });

  console.log(`Created users: ${user1.id}, ${user2.id}`);

  const gift1 = await prisma.gift.create({
    data: {
      ownerId: user2.id,
      symbol: '⭐',
      model: 'STAR_1000',
      background: 'blue',
      pattern: 'gradient',
      rarity: 'LEGENDARY',
      telegramGiftId: 'gift_demo_1',
      status: 'IN_INVENTORY',
    },
  });

  const gift2 = await prisma.gift.create({
    data: {
      ownerId: user2.id,
      symbol: '🎁',
      model: 'GIFT_500',
      background: 'red',
      pattern: 'solid',
      rarity: 'EPIC',
      telegramGiftId: 'gift_demo_2',
      status: 'IN_INVENTORY',
    },
  });

  const gift3 = await prisma.gift.create({
    data: {
      ownerId: user2.id,
      symbol: '💎',
      model: 'DIAMOND_200',
      background: 'green',
      pattern: 'sparkle',
      rarity: 'RARE',
      telegramGiftId: 'gift_demo_3',
      status: 'IN_INVENTORY',
    },
  });

  console.log(`Created gifts: ${gift1.id}, ${gift2.id}, ${gift3.id}`);

  const listing1 = await prisma.listing.create({
    data: {
      giftId: gift1.id,
      sellerId: user2.id,
      price: 100,
      status: 'ACTIVE',
    },
  });

  await prisma.gift.update({
    where: { id: gift1.id },
    data: { status: 'LISTED' },
  });

  const listing2 = await prisma.listing.create({
    data: {
      giftId: gift2.id,
      sellerId: user2.id,
      price: 50,
      status: 'ACTIVE',
    },
  });

  await prisma.gift.update({
    where: { id: gift2.id },
    data: { status: 'LISTED' },
  });

  console.log(`Created listings: ${listing1.id}, ${listing2.id}`);

  console.log('✅ Seeding complete!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
