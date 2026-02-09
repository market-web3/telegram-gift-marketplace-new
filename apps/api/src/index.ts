import Fastify from 'fastify';
import cors from '@fastify/cors';
import { marketplaceRoutes } from './routes/marketplace';
import { userRoutes } from './routes/user';
import { walletRoutes } from './routes/wallet';
import { walletMonitor } from './services/wallet-monitor';
import dotenv from 'dotenv';
import Redis from 'ioredis';

dotenv.config();

const fastify = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
  },
});

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

async function start() {
  try {
    await fastify.register(cors, {
      origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
      credentials: true,
    });

    fastify.get('/health', async () => {
      return { status: 'ok', timestamp: new Date().toISOString() };
    });

    await fastify.register(marketplaceRoutes, { prefix: '/api/marketplace' });
    await fastify.register(userRoutes, { prefix: '/api/user' });
    await fastify.register(walletRoutes, { prefix: '/api/wallet' });

    fastify.setErrorHandler((error, request, reply) => {
      fastify.log.error(error);
      
      if (error.validation) {
        return reply.code(400).send({
          error: 'Validation error',
          details: error.validation,
        });
      }

      return reply.code(error.statusCode || 500).send({
        error: error.message || 'Internal server error',
      });
    });

    const port = parseInt(process.env.PORT || '3001', 10);
    const host = process.env.HOST || '0.0.0.0';

    await fastify.listen({ port, host });
    console.log(`🚀 API server running on http://${host}:${port}`);

    await walletMonitor.start();
    console.log('💼 Wallet monitor started');
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();

export { redis };
