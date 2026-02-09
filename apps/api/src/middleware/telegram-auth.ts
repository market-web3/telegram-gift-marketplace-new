import { FastifyRequest, FastifyReply } from 'fastify';
import crypto from 'crypto';

const BOT_TOKEN = process.env.BOT_TOKEN!;

interface TelegramInitData {
  query_id?: string;
  user?: {
    id: number;
    first_name: string;
    last_name?: string;
    username?: string;
    language_code?: string;
  };
  auth_date: number;
  hash: string;
}

export function parseTelegramInitData(initData: string): TelegramInitData | null {
  try {
    const params = new URLSearchParams(initData);
    const data: any = {};
    
    params.forEach((value, key) => {
      if (key === 'user') {
        data[key] = JSON.parse(value);
      } else {
        data[key] = value;
      }
    });

    return data as TelegramInitData;
  } catch (error) {
    return null;
  }
}

export function validateTelegramInitData(initData: string): boolean {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    
    if (!hash) return false;

    params.delete('hash');
    
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');

    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(BOT_TOKEN)
      .digest();

    const calculatedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    if (calculatedHash !== hash) {
      return false;
    }

    const authDate = parseInt(params.get('auth_date') || '0');
    const currentTime = Math.floor(Date.now() / 1000);
    
    if (currentTime - authDate > 86400) {
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error validating Telegram init data:', error);
    return false;
  }
}

export async function telegramAuthMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const initData = request.headers['x-telegram-init-data'] as string;

  if (!initData) {
    return reply.code(401).send({ error: 'Missing Telegram init data' });
  }

  if (!validateTelegramInitData(initData)) {
    return reply.code(401).send({ error: 'Invalid Telegram init data' });
  }

  const parsedData = parseTelegramInitData(initData);
  if (!parsedData || !parsedData.user) {
    return reply.code(401).send({ error: 'Invalid user data' });
  }

  request.telegramUser = parsedData.user;
}

declare module 'fastify' {
  interface FastifyRequest {
    telegramUser?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
      language_code?: string;
    };
  }
}
