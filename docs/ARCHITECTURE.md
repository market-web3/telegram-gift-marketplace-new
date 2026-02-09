# Architecture Documentation

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                      Telegram Users                          │
└─────────────────────────────────────────────────────────────┘
                            │
                ┌───────────┴───────────┐
                │                       │
                ▼                       ▼
    ┌──────────────────┐    ┌──────────────────┐
    │  Telegram Bot    │    │   Telegram TWA   │
    │   (Grammy.js)    │    │   (Next.js 14)   │
    └──────────────────┘    └──────────────────┘
                │                       │
                │                       │
                └───────────┬───────────┘
                            │
                            ▼
                ┌──────────────────────┐
                │    Fastify API       │
                │  (REST Endpoints)    │
                └──────────────────────┘
                            │
            ┌───────────────┼───────────────┐
            │               │               │
            ▼               ▼               ▼
    ┌──────────┐    ┌──────────┐    ┌──────────┐
    │PostgreSQL│    │  Redis   │    │  Prisma  │
    │    DB    │    │  Cache   │    │   ORM    │
    └──────────┘    └──────────┘    └──────────┘
```

## Technology Stack

### Frontend (TWA)
- **Next.js 14**: React framework with App Router
- **Tailwind CSS**: Utility-first styling
- **Telegram WebApp SDK**: Native Telegram integration
- **Axios**: HTTP client with auth interceptor

### Backend (API)
- **Fastify**: High-performance web framework
- **Prisma**: Type-safe ORM
- **Zod**: Schema validation
- **IORedis**: Redis client

### Bot
- **Grammy**: Modern Telegram Bot framework
- **Prisma**: Database access
- **IORedis**: Pub/sub messaging

### Database
- **PostgreSQL 16**: Primary database
- **Redis 7**: Cache and distributed locks

### Infrastructure
- **Docker**: Containerization
- **Docker Compose**: Orchestration
- **Nginx**: Reverse proxy
- **Let's Encrypt**: SSL certificates

## Data Flow

### 1. Gift Deposit Flow

```
User → Bot (Gift Message)
  ↓
Bot detects gift
  ↓
Create Gift record (status: IN_INVENTORY)
  ↓
Create Transaction (type: DEPOSIT)
  ↓
Publish Redis event (gift:deposited)
  ↓
User notified
```

### 2. Create Listing Flow

```
User → TWA (Create Listing)
  ↓
TWA → API (POST /marketplace/listings)
  ↓
API validates Telegram auth
  ↓
Start DB transaction
  ├─ Check gift ownership
  ├─ Check gift status (IN_INVENTORY)
  ├─ Create Listing
  └─ Update Gift (status: LISTED)
  ↓
Commit transaction
  ↓
Return listing data
```

### 3. Purchase Flow (with Locking)

```
User → TWA (Purchase Gift)
  ↓
TWA → API (POST /marketplace/purchase)
  ↓
API validates Telegram auth
  ↓
Acquire Redis lock (lock:listing:ID)
  ↓
Start DB transaction (SERIALIZABLE)
  ├─ SELECT listing FOR UPDATE
  ├─ Check listing.status = ACTIVE
  ├─ Check buyer.balance >= listing.price
  ├─ UPDATE buyer.balance -= price
  ├─ UPDATE seller.balance += price
  ├─ UPDATE gift.ownerId = buyer
  ├─ UPDATE gift.status = IN_INVENTORY
  ├─ UPDATE listing.status = SOLD
  ├─ CREATE Transaction (type: PURCHASE)
  └─ CREATE Transaction (type: SALE)
  ↓
Commit transaction
  ↓
Release Redis lock
  ↓
Publish Redis event (purchase:completed)
  ↓
Return success
```

### 4. Offer Flow (with Escrow)

```
Buyer → TWA (Make Offer)
  ↓
TWA → API (POST /marketplace/offers)
  ↓
Start DB transaction
  ├─ Check listing status
  ├─ Check buyer balance
  ├─ UPDATE buyer.balance -= offer.amount (ESCROW)
  ├─ CREATE Offer (status: PENDING)
  └─ CREATE Transaction (type: OFFER_PAYMENT)
  ↓
Commit transaction
  ↓
Seller sees pending offer

Seller → TWA (Accept Offer)
  ↓
TWA → API (POST /marketplace/offers/:id/accept)
  ↓
Acquire Redis lock (lock:offer:ID)
  ↓
Start DB transaction (SERIALIZABLE)
  ├─ SELECT offer FOR UPDATE
  ├─ UPDATE seller.balance += offer.amount
  ├─ UPDATE gift.ownerId = buyer
  ├─ UPDATE gift.status = IN_INVENTORY
  ├─ UPDATE listing.status = SOLD
  ├─ UPDATE offer.status = ACCEPTED
  ├─ Reject other pending offers
  ├─ Refund other buyers
  └─ CREATE Transactions
  ↓
Commit transaction
  ↓
Release Redis lock
```

## Concurrency Control

### 1. Database-Level Locking

**Row-Level Locks:**
```sql
BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;

SELECT * FROM listings 
WHERE id = $1 
FOR UPDATE;  -- Acquire exclusive row lock

-- Perform updates...

COMMIT;  -- Release lock
```

**Why?**
- Prevents two users from purchasing the same gift
- Ensures serializable execution
- ACID guarantees

### 2. Redis Distributed Locks

```typescript
const lockKey = `lock:listing:${listingId}`;
const lockValue = Date.now().toString();
const lockTTL = 30; // seconds

// Try to acquire lock
const acquired = await redis.set(lockKey, lockValue, 'EX', lockTTL, 'NX');

if (!acquired) {
  throw new Error('Another transaction in progress');
}

try {
  // Perform operation
  await performOperation();
} finally {
  // Release lock only if we still own it
  const currentValue = await redis.get(lockKey);
  if (currentValue === lockValue) {
    await redis.del(lockKey);
  }
}
```

**Why?**
- Cross-server coordination
- Prevents concurrent modifications
- Timeout protection

### 3. Transaction Isolation Levels

```typescript
await prisma.$transaction(
  async (tx) => {
    // All operations here
  },
  {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    maxWait: 5000,    // Wait up to 5s for lock
    timeout: 10000,   // Transaction timeout
  }
);
```

**Isolation Levels:**
- `READ UNCOMMITTED`: Dirty reads possible
- `READ COMMITTED`: Default, prevents dirty reads
- `REPEATABLE READ`: Prevents non-repeatable reads
- `SERIALIZABLE`: **Used here** - Full isolation

## Security Architecture

### 1. Telegram Authentication

```typescript
// Validate initData from Telegram
function validateTelegramInitData(initData: string): boolean {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  params.delete('hash');
  
  // Sort params
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  
  // Generate secret key
  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(BOT_TOKEN)
    .digest();
  
  // Calculate hash
  const calculatedHash = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');
  
  // Verify
  if (calculatedHash !== hash) return false;
  
  // Check timestamp (max 24h old)
  const authDate = parseInt(params.get('auth_date') || '0');
  const currentTime = Math.floor(Date.now() / 1000);
  if (currentTime - authDate > 86400) return false;
  
  return true;
}
```

### 2. API Security Layers

```
Request
  ↓
CORS Middleware (allowed origins)
  ↓
Telegram Auth Middleware (validate initData)
  ↓
Rate Limiting (optional)
  ↓
Input Validation (Zod schemas)
  ↓
Authorization (check ownership)
  ↓
Business Logic
  ↓
Response
```

### 3. SQL Injection Prevention

Prisma uses parameterized queries:

```typescript
// ✅ Safe - Prisma parameterized
await prisma.user.findUnique({
  where: { id: userId }
});

// ❌ Dangerous - Raw SQL
await prisma.$queryRaw`SELECT * FROM users WHERE id = ${userId}`;

// ✅ Safe - Use Prisma.sql for raw queries
await prisma.$queryRaw(
  Prisma.sql`SELECT * FROM users WHERE id = ${userId}`
);
```

## Scalability Strategies

### 1. Horizontal Scaling

**Multiple API Instances:**
```yaml
# docker-compose.scale.yml
services:
  api:
    deploy:
      replicas: 3
```

**Load Balancer (Nginx):**
```nginx
upstream api_backend {
    least_conn;  # Route to least busy server
    server api-1:3001;
    server api-2:3001;
    server api-3:3001;
}
```

### 2. Database Optimization

**Connection Pooling:**
```typescript
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL + '?connection_limit=20',
    },
  },
});
```

**Read Replicas:**
```typescript
// Master for writes
const prismaMaster = new PrismaClient({
  datasources: {
    db: { url: process.env.DATABASE_MASTER_URL },
  },
});

// Replica for reads
const prismaReplica = new PrismaClient({
  datasources: {
    db: { url: process.env.DATABASE_REPLICA_URL },
  },
});
```

**Indexes:**
```sql
CREATE INDEX CONCURRENTLY idx_listings_status_price 
ON listings(status, price);

CREATE INDEX CONCURRENTLY idx_gifts_owner_status 
ON gifts(owner_id, status);

CREATE INDEX CONCURRENTLY idx_transactions_user_date 
ON transactions(from_user_id, created_at DESC);
```

### 3. Caching Strategy

**Redis Caching:**
```typescript
// Cache listing data
async function getListing(id: string) {
  const cacheKey = `listing:${id}`;
  
  // Try cache first
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);
  
  // Query database
  const listing = await prisma.listing.findUnique({
    where: { id },
    include: { gift: true, seller: true },
  });
  
  // Store in cache (5 min TTL)
  await redis.setex(cacheKey, 300, JSON.stringify(listing));
  
  return listing;
}

// Invalidate on update
async function updateListing(id: string, data: any) {
  const listing = await prisma.listing.update({
    where: { id },
    data,
  });
  
  // Invalidate cache
  await redis.del(`listing:${id}`);
  
  return listing;
}
```

## Monitoring and Observability

### 1. Application Metrics

```typescript
// Track API response times
const responseTimeHistogram = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration',
  labelNames: ['method', 'route', 'status'],
});

fastify.addHook('onResponse', (request, reply, done) => {
  const duration = reply.getResponseTime();
  responseTimeHistogram.labels(
    request.method,
    request.routerPath,
    reply.statusCode.toString()
  ).observe(duration / 1000);
  done();
});
```

### 2. Database Monitoring

```sql
-- Active connections
SELECT count(*) FROM pg_stat_activity;

-- Slow queries
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 10;

-- Lock monitoring
SELECT * FROM pg_locks WHERE NOT granted;

-- Table sizes
SELECT 
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

### 3. Redis Monitoring

```bash
# Real-time stats
redis-cli INFO stats

# Monitor commands
redis-cli MONITOR

# Memory usage
redis-cli INFO memory
```

## Error Handling

### 1. Error Types

```typescript
class MarketplaceError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = 'MarketplaceError';
  }
}

class InsufficientBalanceError extends MarketplaceError {
  constructor() {
    super('Insufficient balance', 'INSUFFICIENT_BALANCE', 400);
  }
}

class ListingNotFoundError extends MarketplaceError {
  constructor() {
    super('Listing not found', 'LISTING_NOT_FOUND', 404);
  }
}
```

### 2. Global Error Handler

```typescript
fastify.setErrorHandler((error, request, reply) => {
  // Log error
  fastify.log.error({
    error: error.message,
    stack: error.stack,
    url: request.url,
    method: request.method,
  });
  
  // Handle known errors
  if (error instanceof MarketplaceError) {
    return reply.code(error.statusCode).send({
      error: error.message,
      code: error.code,
    });
  }
  
  // Handle validation errors
  if (error.validation) {
    return reply.code(400).send({
      error: 'Validation error',
      details: error.validation,
    });
  }
  
  // Generic error
  return reply.code(500).send({
    error: 'Internal server error',
  });
});
```

## Deployment Architecture

### Development
```
┌─────────────┐
│  Developer  │
│   Machine   │
│             │
│ ┌─────────┐ │
│ │ Next.js │ │  :3000
│ └─────────┘ │
│             │
│ ┌─────────┐ │
│ │ Fastify │ │  :3001
│ └─────────┘ │
│             │
│ ┌─────────┐ │
│ │   Bot   │ │
│ └─────────┘ │
└─────────────┘
      │
      ▼
┌─────────────┐
│   Docker    │
│ ┌─────────┐ │
│ │PostgreSQL│ │
│ └─────────┘ │
│ ┌─────────┐ │
│ │  Redis  │ │
│ └─────────┘ │
└─────────────┘
```

### Production
```
┌──────────────────────────────────────┐
│           Load Balancer              │
│              (Nginx)                 │
└──────────────────────────────────────┘
                  │
      ┌───────────┼───────────┐
      │                       │
      ▼                       ▼
┌──────────┐            ┌──────────┐
│  Web     │            │   API    │
│  Node 1  │            │  Node 1  │
└──────────┘            └──────────┘
      │                       │
┌──────────┐            ┌──────────┐
│  Web     │            │   API    │
│  Node 2  │            │  Node 2  │
└──────────┘            └──────────┘
                              │
                  ┌───────────┼───────────┐
                  │                       │
                  ▼                       ▼
            ┌──────────┐            ┌──────────┐
            │PostgreSQL│            │  Redis   │
            │ + Replica│            │ Cluster  │
            └──────────┘            └──────────┘
```

## Future Improvements

### 1. WebSocket Integration

Real-time updates:
```typescript
// Server
io.on('connection', (socket) => {
  socket.on('subscribe:listings', () => {
    socket.join('listings');
  });
});

// Emit on purchase
io.to('listings').emit('listing:sold', { listingId });
```

### 2. Event Sourcing

Store all state changes as events:
```typescript
interface Event {
  id: string;
  type: 'GiftDeposited' | 'ListingCreated' | 'GiftPurchased';
  aggregateId: string;
  data: any;
  timestamp: Date;
}

// Replay events to rebuild state
async function rebuildState(aggregateId: string) {
  const events = await getEvents(aggregateId);
  return events.reduce((state, event) => apply(state, event), initialState);
}
```

### 3. GraphQL API

Alternative to REST:
```graphql
type Query {
  listings(filters: ListingFilters): [Listing!]!
  user(id: ID!): User
}

type Mutation {
  purchaseGift(listingId: ID!): Purchase!
  createOffer(input: CreateOfferInput!): Offer!
}

type Subscription {
  listingUpdated(id: ID!): Listing!
}
```

---

This architecture is designed for:
- **High concurrency**: 1000+ simultaneous users
- **Data integrity**: No double-spending or race conditions
- **Scalability**: Horizontal scaling ready
- **Maintainability**: Clear separation of concerns
- **Security**: Multiple layers of protection
