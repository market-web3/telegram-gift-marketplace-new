import { Bot, Context, InlineKeyboard } from 'grammy';
import { prisma } from '@repo/db';
import Redis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

const bot = new Bot(process.env.BOT_TOKEN!);
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

const BOT_BANK_USER_ID = process.env.BOT_BANK_USER_ID || 'BOT_BANK';
const WEBAPP_URL = process.env.WEBAPP_URL || 'https://your-app.com';

bot.command('start', async (ctx: Context) => {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  let user = await prisma.user.findUnique({
    where: { telegramId: BigInt(telegramId) },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        telegramId: BigInt(telegramId),
        username: ctx.from?.username,
        firstName: ctx.from?.first_name,
        lastName: ctx.from?.last_name,
      },
    });
  }

  const keyboard = new InlineKeyboard()
    .webApp('🎁 Open Marketplace', WEBAPP_URL);

  await ctx.reply(
    `Welcome to the Telegram Gift Marketplace! 🎁\n\n` +
    `Your Balance: ${user.balance} TON\n\n` +
    `Use this bot to:\n` +
    `• Deposit gifts to sell\n` +
    `• Browse and buy gifts\n` +
    `• Manage your inventory\n\n` +
    `Click the button below to open the marketplace:`,
    { reply_markup: keyboard }
  );
});

bot.command('balance', async (ctx: Context) => {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  const user = await prisma.user.findUnique({
    where: { telegramId: BigInt(telegramId) },
  });

  if (!user) {
    await ctx.reply('Please use /start first to register.');
    return;
  }

  await ctx.reply(`💰 Your Balance: ${user.balance} TON`);
});

bot.command('deposit', async (ctx: Context) => {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  const user = await prisma.user.findUnique({
    where: { telegramId: BigInt(telegramId) },
  });

  if (!user) {
    await ctx.reply('Please use /start first to register.');
    return;
  }

  await ctx.reply(
    `To deposit a gift:\n\n` +
    `1. Send the gift to @${BOT_BANK_USER_ID}\n` +
    `2. The bot will automatically detect and credit your account\n` +
    `3. You can then list it for sale in the marketplace`
  );
});

bot.on('message:gift', async (ctx: Context) => {
const telegramId = ctx.from?.id;
if (!telegramId) return;

const gift = ctx.message?.gift;
if (!gift) return;

const user = await prisma.user.findUnique({
  where: { telegramId: BigInt(telegramId) },
});

if (!user) {
  await ctx.reply('Please use /start first to register.');
  return;
}

try {
  const giftId = `gift_${gift.id || Date.now()}_${telegramId}`;
  const rarity = determineRarity(gift.star_count || 0);
  const dropRate = calculateDropRate(rarity);
  const floorPrice = calculateFloorPrice(rarity);

  await prisma.$transaction(async (tx) => {
    await tx.gift.create({
      data: {
        ownerId: user.id,
        symbol: gift.star_count?.toString() || 'UNKNOWN',
        model: gift.id || 'UNKNOWN',
        background: 'default',
        pattern: null,
        rarity,
        dropRate,
        floorPrice,
        telegramGiftId: giftId,
        status: 'IN_INVENTORY',
      },
    });

    await tx.transaction.create({
      data: {
        toUserId: user.id,
        amount: 0,
        type: 'DEPOSIT',
        status: 'COMPLETED',
        description: `Deposited gift ${gift.id}`,
        completedAt: new Date(),
      },
    });
  });

  await ctx.reply(
    `✅ Gift deposited successfully!\n\n` +
    `🎁 ${gift.star_count} Star Gift\n` +
    `⭐ Rarity: ${rarity}\n` +
    `📊 Drop Rate: ${dropRate}%\n` +
    `💎 Floor Price: ${floorPrice} TON\n\n` +
    `You can now list it for sale in the marketplace.`
  );

  await redis.publish('gift:deposited', JSON.stringify({
    userId: user.id,
    telegramId: telegramId,
    giftId: giftId,
  }));
} catch (error) {
  console.error('Error processing gift deposit:', error);
  await ctx.reply('Failed to process gift deposit. Please try again.');
}
});

// Listen for withdrawal events from Redis
redis.subscribe('gift:withdrawal');

redis.on('message', async (channel, message) => {
if (channel === 'gift:withdrawal') {
  try {
    const withdrawalData = JSON.parse(message);
    const { userId, giftId, telegramId } = withdrawalData;

    console.log(`Processing withdrawal for user ${userId}, gift ${giftId}`);

    // In a real implementation, this would send the actual gift to the user
    // For now, we'll just notify the user that the withdrawal is complete
    await bot.api.sendMessage(telegramId,
      `🎁 Gift Withdrawal Complete!\n\n` +
      `Your gift has been successfully withdrawn to your Telegram account.\n` +
      `You can now send it to friends or use it in Telegram.`
    );

    console.log(`Withdrawal notification sent to user ${telegramId}`);
  } catch (error) {
    console.error('Error processing withdrawal:', error);
  }
}
});

bot.command('send', async (ctx: Context) => {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  await ctx.reply(
    `📤 To send a gift:\n\n` +
    `1. Go to your inventory in the marketplace\n` +
    `2. Select the gift you want to send\n` +
    `3. Use the "Send to Friend" option\n` +
    `4. Enter the recipient's Telegram username or ID\n\n` +
    `Note: You can only send gifts that are in your inventory (not listed for sale).`
  );
});

bot.command('withdraw', async (ctx: Context) => {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  const user = await prisma.user.findUnique({
    where: { telegramId: BigInt(telegramId) },
  });

  if (!user) {
    await ctx.reply('Please use /start first to register.');
    return;
  }

  const gifts = await prisma.gift.findMany({
    where: {
      ownerId: user.id,
      status: 'IN_INVENTORY',
    },
  });

  if (gifts.length === 0) {
    await ctx.reply('You have no gifts available for withdrawal. Only gifts in your inventory (not listed for sale) can be withdrawn.');
    return;
  }

  await ctx.reply(
    `🎁 To withdraw a gift to your Telegram account:\n\n` +
    `1. Go to your inventory in the marketplace\n` +
    `2. Select the gift you want to withdraw\n` +
    `3. Use the "Withdraw to Telegram" option\n\n` +
    `Available gifts for withdrawal: ${gifts.length}\n` +
    `Note: You can only withdraw gifts that are in your inventory (not listed for sale).`
  );
});

function determineRarity(starCount: number): string {
  if (starCount >= 1000) return 'LEGENDARY';
  if (starCount >= 500) return 'EPIC';
  if (starCount >= 100) return 'RARE';
  return 'COMMON';
}

function calculateDropRate(rarity: string): string {
  switch (rarity) {
    case 'LEGENDARY':
      return '0.5';
    case 'EPIC':
      return '2.0';
    case 'RARE':
      return '8.0';
    default:
      return '25.0';
  }
}

function calculateFloorPrice(rarity: string): string {
  switch (rarity) {
    case 'LEGENDARY':
      return '1000';
    case 'EPIC':
      return '250';
    case 'RARE':
      return '50';
    default:
      return '10';
  }
}

bot.catch((err) => {
  console.error('Bot error:', err);
});

export async function startBot() {
  console.log('Starting Telegram bot...');
  await bot.start();
  console.log('Bot is running!');
}

export { bot, redis };

if (require.main === module) {
  startBot().catch(console.error);
}
