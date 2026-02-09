# Telegram Gift Marketplace

A production-ready Telegram Web App (TWA) for buying and selling Telegram gifts with an off-chain virtual balance (TON-based) and Bot Bank mechanism.

## 🏗️ Architecture

This is a monorepo containing:

- **apps/web**: Next.js 14 TWA frontend with Tailwind CSS
- **apps/api**: Fastify API server with Telegram auth middleware
- **packages/db**: Prisma database layer with PostgreSQL
- **packages/bot**: Grammy Telegram bot for gift deposits/withdrawals

## 🚀 Features

- ✅ **Marketplace**: Browse, filter, and purchase gifts
- ✅ **Inventory Management**: List gifts for sale or keep in inventory
- ✅ **Offers System**: Make and accept offers on listings
- ✅ **Activity Log**: Complete transaction history
- ✅ **Bot Bank**: Deposit gifts by sending to bot, withdraw to Telegram
- ✅ **Concurrency Safe**: Row-level locking with `FOR UPDATE` to prevent race conditions
- ✅ **Telegram Auth**: Secure `initData` validation on all API routes
- ✅ **Real-time**: Redis pub/sub for instant updates

## 📦 Database Schema

### Core Models

- **User**: Telegram users with virtual TON balance
- **Gift**: Digital gifts with symbol, model, background, rarity
- **Listing**: Active marketplace listings with pricing
- **Offer**: Buy/sell offers with escrow mechanism
- **Transaction**: Complete audit trail of all financial operations

### Race Condition Prevention

The marketplace service uses:
- PostgreSQL `SERIALIZABLE` isolation level
- Row-level locking with `SELECT ... FOR UPDATE`
- Redis distributed locks for additional safety
- Atomic transactions for all balance operations

## 🛠️ Setup

### Prerequisites

- Node.js 20+
- pnpm 8+
- Docker & Docker Compose
- Telegram Bot Token (from [@BotFather](https://t.me/botfather))

### Installation

1. **Clone and install dependencies**:
```bash
pnpm install
```

2. **Configure environment**:
```bash
cp .env.example .env
# Edit .env with your values
```

3. **Setup database**:
```bash
# Start PostgreSQL and Redis
docker-compose up -d postgres redis

# Generate Prisma client
pnpm db:generate

# Run migrations
pnpm db:migrate
```

4. **Start development servers**:
```bash
# Terminal 1: API
pnpm --filter @repo/api dev

# Terminal 2: Web
pnpm --filter @repo/web dev

# Terminal 3: Bot
pnpm --filter @repo/bot dev
```

### Docker Deployment

```bash
# Build and run all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## 🔐 Security

### Telegram Authentication

All API routes use the `telegramAuthMiddleware` which:
1. Extracts `X-Telegram-Init-Data` header
2. Validates HMAC signature using bot token
3. Checks timestamp (max 24h old)
4. Attaches user data to request

```typescript
// Example protected route
fastify.addHook('preHandler', telegramAuthMiddleware);
fastify.get('/protected', async (request) => {
  const user = request.telegramUser; // Guaranteed to exist
  // ...
});
```

### Database Security

- Row-level locking prevents double-spending
- Serializable isolation prevents phantom reads
- All balance operations are atomic
- Transaction logs for audit trail

## 📱 Telegram Bot Commands

- `/start` - Register and open marketplace
- `/balance` - Check your TON balance
- `/deposit` - Get deposit instructions
- `/withdraw` - Get withdrawal instructions

### Gift Detection

The bot automatically detects when users send gifts:
1. Gift message received
2. Gift stored in database
3. User notified
4. Gift appears in inventory

## 🎨 Frontend Components

### Pages

- **Marketplace** (`/marketplace`): Browse and buy gifts
- **Inventory** (`/inventory`): Manage your gifts
- **Activity** (`/activity`): View transaction history

### Key Components

- `GiftCard`: Marketplace listing with buy/offer actions
- `InventoryCard`: Gift management with listing creation
- `TransactionItem`: Activity log entry
- `FilterBar`: Advanced marketplace filtering
- `TabNav`: Main navigation

### Hooks

- `useTelegram()`: Access Telegram WebApp API and user data
- `useAPI()`: Pre-configured axios instance with auth

## 🔄 API Endpoints

### User

- `GET /api/user/me` - Get current user profile
- `GET /api/user/inventory` - Get user's gifts
- `GET /api/user/transactions` - Get transaction history
- `GET /api/user/balance` - Get current balance
- `POST /api/user/withdraw-gift` - Withdraw gift to Telegram

### Marketplace

- `GET /api/marketplace/listings` - List active listings (with filters)
- `GET /api/marketplace/listings/:id` - Get listing details
- `POST /api/marketplace/listings` - Create new listing
- `DELETE /api/marketplace/listings/:id` - Cancel listing
- `POST /api/marketplace/purchase` - Purchase gift instantly
- `POST /api/marketplace/offers` - Create offer
- `POST /api/marketplace/offers/:id/accept` - Accept offer
- `POST /api/marketplace/offers/:id/reject` - Reject offer
- `GET /api/marketplace/offers/received` - Get offers on your listings
- `GET /api/marketplace/offers/sent` - Get your offers

## 🏦 Bot Bank System

The Bot Bank is a virtual escrow system:

1. **Deposit Flow**:
   - User sends gift to bot
   - Bot detects gift message
   - Gift stored with user as owner
   - Status: `IN_INVENTORY`

2. **Listing Flow**:
   - User creates listing from inventory
   - Gift status changes to `LISTED`
   - Appears in marketplace

3. **Purchase Flow**:
   - Buyer's balance checked and locked
   - Balance transferred to seller
   - Gift ownership transferred
   - Gift status back to `IN_INVENTORY`
   - All operations in single transaction

4. **Withdrawal Flow**:
   - User requests withdrawal from inventory
   - Gift status changes to `WITHDRAWN`
   - Transaction recorded with type `WITHDRAWAL`
   - Bot sends notification to user
   - Gift removed from marketplace availability

## 🧪 Testing Concurrency

Simulate 1000+ concurrent users:

```bash
# Install load testing tool
npm i -g artillery

# Create test scenario
cat > load-test.yml << EOF
config:
  target: 'http://localhost:3001'
  phases:
    - duration: 60
      arrivalRate: 50
scenarios:
  - name: "Purchase gift"
    flow:
      - post:
          url: "/api/marketplace/purchase"
          headers:
            X-Telegram-Init-Data: "{{ initData }}"
          json:
            listingId: "{{ listingId }}"
EOF

artillery run load-test.yml
```

## 📊 Monitoring

### Database Queries

Enable Prisma query logging:

```typescript
const prisma = new PrismaClient({
  log: ['query', 'info', 'warn', 'error'],
});
```

### Redis Events

Subscribe to marketplace events:

```typescript
redis.subscribe('purchase:completed', 'gift:deposited');

redis.on('message', (channel, message) => {
  console.log(`Event on ${channel}:`, JSON.parse(message));
});
```

## 🚧 Production Checklist

- [ ] Set strong database password
- [ ] Configure ALLOWED_ORIGINS to your domain
- [ ] Enable Prisma connection pooling
- [ ] Set up Redis Cluster for HA
- [ ] Configure CDN for static assets
- [ ] Set up error tracking (Sentry)
- [ ] Enable rate limiting
- [ ] Configure backup strategy
- [ ] Set up monitoring (Prometheus/Grafana)
- [ ] Enable HTTPS
- [ ] Configure domain for TWA

## 📝 Development Scripts

```bash
# Install dependencies
pnpm install

# Generate Prisma client
pnpm db:generate

# Create and apply migration
pnpm db:migrate

# Open Prisma Studio
pnpm db:studio

# Push schema without migration
pnpm db:push

# Run all services in dev mode
pnpm dev

# Build all packages
pnpm build

# Type check
pnpm typecheck

# Lint code
pnpm lint
```

## 🤝 Contributing

1. Create feature branch
2. Make changes
3. Test thoroughly
4. Submit PR

## 📄 License

MIT

## 🆘 Support

For issues or questions:
1. Check existing GitHub issues
2. Create new issue with detailed description
3. Join our Telegram community

## 🎯 Roadmap

- [x] Gift withdrawal to Telegram
- [ ] Real TON blockchain integration
- [ ] Gift trading history charts
- [ ] User reputation system
- [ ] Advanced search with Elasticsearch
- [ ] Mobile native apps
- [ ] Gift preview images
- [ ] Auction system
- [ ] Bulk operations
- [ ] Admin dashboard

---

Built with ❤️ for the Telegram ecosystem
