# Testing Guide

## Test Concurrency and Race Conditions

This marketplace is designed to handle 1,000+ concurrent users safely. Here's how to test it.

## Prerequisites

```bash
npm install -g artillery k6
```

## Unit Tests (Future Implementation)

```bash
# Install testing dependencies
pnpm add -D vitest @vitest/ui

# Run tests
pnpm test

# Watch mode
pnpm test:watch
```

## Load Testing

### Artillery Test

Create `tests/load/marketplace.yml`:

```yaml
config:
  target: 'http://localhost:3001'
  phases:
    - duration: 60
      arrivalRate: 20
      name: "Warm up"
    - duration: 120
      arrivalRate: 50
      name: "Peak load"
    - duration: 60
      arrivalRate: 10
      name: "Cool down"
  processor: "./processor.js"

scenarios:
  - name: "Browse and purchase"
    flow:
      - get:
          url: "/api/marketplace/listings"
          headers:
            X-Telegram-Init-Data: "{{ $randomString() }}"
      - think: 2
      - post:
          url: "/api/marketplace/purchase"
          headers:
            X-Telegram-Init-Data: "{{ initData }}"
          json:
            listingId: "{{ listingId }}"
```

Run the test:

```bash
artillery run tests/load/marketplace.yml
```

### K6 Load Test

Create `tests/load/concurrent-purchases.js`:

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 100 },
    { duration: '1m', target: 500 },
    { duration: '30s', target: 1000 },
    { duration: '2m', target: 1000 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.1'],
  },
};

export default function () {
  const params = {
    headers: {
      'Content-Type': 'application/json',
      'X-Telegram-Init-Data': 'test_data',
    },
  };

  // Get listings
  const listings = http.get('http://localhost:3001/api/marketplace/listings', params);
  check(listings, {
    'listings status is 200': (r) => r.status === 200,
  });

  if (listings.json('listings').length > 0) {
    const listingId = listings.json('listings.0.id');

    // Try to purchase
    const purchase = http.post(
      'http://localhost:3001/api/marketplace/purchase',
      JSON.stringify({ listingId }),
      params
    );

    check(purchase, {
      'purchase status is 200 or 400': (r) => r.status === 200 || r.status === 400,
    });
  }

  sleep(1);
}
```

Run with K6:

```bash
k6 run tests/load/concurrent-purchases.js
```

## Manual Testing Scenarios

### Test Double-Spending Prevention

1. Create a listing with price 100 TON
2. Ensure buyer has exactly 100 TON balance
3. Open two browser tabs
4. Try to purchase the same item simultaneously from both tabs
5. **Expected**: One succeeds, one fails with appropriate error

### Test Offer Escrow

1. User A creates listing for 100 TON
2. User B makes offer for 80 TON
3. Verify User B's balance decreased by 80 TON
4. User A rejects offer
5. Verify User B's balance increased by 80 TON

### Test Race Condition in Offers

1. Create listing with price 100 TON
2. Have 3 users make offers simultaneously
3. Seller accepts one offer
4. **Expected**: Other offers are automatically refunded

### Test Database Locks

Run this SQL query during load testing:

```sql
-- Monitor locks
SELECT 
  locktype, 
  relation::regclass, 
  mode, 
  granted,
  pid
FROM pg_locks 
WHERE NOT granted
ORDER BY pid;

-- Monitor active transactions
SELECT 
  pid,
  now() - pg_stat_activity.query_start AS duration,
  query,
  state
FROM pg_stat_activity
WHERE state != 'idle'
ORDER BY duration DESC;
```

## Performance Benchmarks

### Target Metrics

- **API Response Time**: p95 < 500ms
- **Purchase Transaction**: < 1s end-to-end
- **Concurrent Users**: 1,000+
- **Failed Requests**: < 0.1%
- **Database Deadlocks**: 0

### Monitoring During Tests

#### API Server

```bash
# Watch response times
docker-compose logs -f api | grep "ms"

# Monitor memory usage
docker stats telegram-marketplace-api
```

#### Database

```bash
# Connection count
docker-compose exec postgres psql -U postgres -d telegram_marketplace -c "
SELECT count(*) FROM pg_stat_activity WHERE state = 'active';
"

# Slow queries
docker-compose exec postgres psql -U postgres -d telegram_marketplace -c "
SELECT query, mean_exec_time, calls 
FROM pg_stat_statements 
ORDER BY mean_exec_time DESC 
LIMIT 10;
"
```

#### Redis

```bash
# Monitor operations
docker-compose exec redis redis-cli monitor

# Stats
docker-compose exec redis redis-cli INFO stats
```

## Stress Testing

### Database Connection Pool Exhaustion

```javascript
// Simulate connection pool exhaustion
const axios = require('axios');

async function stressTest() {
  const requests = [];
  
  for (let i = 0; i < 1000; i++) {
    requests.push(
      axios.get('http://localhost:3001/api/marketplace/listings', {
        headers: { 'X-Telegram-Init-Data': 'test' }
      })
    );
  }

  try {
    await Promise.all(requests);
    console.log('All requests completed successfully');
  } catch (error) {
    console.error('Some requests failed:', error.message);
  }
}

stressTest();
```

### Redis Lock Timeout

```javascript
// Test distributed lock behavior
const Redis = require('ioredis');
const redis = new Redis('redis://localhost:6379');

async function testLockTimeout() {
  const lockKey = 'lock:listing:test123';
  
  // Acquire lock
  const acquired = await redis.set(lockKey, Date.now(), 'EX', 30, 'NX');
  console.log('Lock acquired:', acquired === 'OK');

  // Try to acquire again (should fail)
  const retry = await redis.set(lockKey, Date.now(), 'EX', 30, 'NX');
  console.log('Retry failed (expected):', retry === null);

  // Release lock
  await redis.del(lockKey);
  console.log('Lock released');
}

testLockTimeout();
```

## Integration Tests

```typescript
// tests/integration/marketplace.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@repo/db';
import { marketplaceService } from '@repo/api';

describe('Marketplace Service', () => {
  beforeEach(async () => {
    // Clean database
    await prisma.transaction.deleteMany();
    await prisma.listing.deleteMany();
    await prisma.gift.deleteMany();
    await prisma.user.deleteMany();
  });

  it('should prevent double-spending', async () => {
    // Create users and listing
    const seller = await prisma.user.create({
      data: { telegramId: 1n, balance: 0 }
    });
    
    const buyer = await prisma.user.create({
      data: { telegramId: 2n, balance: 100 }
    });

    const gift = await prisma.gift.create({
      data: {
        ownerId: seller.id,
        symbol: '⭐',
        model: 'TEST',
        background: 'blue',
        rarity: 'COMMON',
        telegramGiftId: 'test1',
      }
    });

    const listing = await prisma.listing.create({
      data: {
        giftId: gift.id,
        sellerId: seller.id,
        price: 100,
      }
    });

    // Try concurrent purchases
    const purchases = [
      marketplaceService.purchaseGift({ listingId: listing.id, buyerId: buyer.id }),
      marketplaceService.purchaseGift({ listingId: listing.id, buyerId: buyer.id }),
    ];

    const results = await Promise.allSettled(purchases);
    
    // Only one should succeed
    const succeeded = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;

    expect(succeeded).toBe(1);
    expect(failed).toBe(1);

    // Verify balances
    const updatedBuyer = await prisma.user.findUnique({ where: { id: buyer.id } });
    const updatedSeller = await prisma.user.findUnique({ where: { id: seller.id } });

    expect(updatedBuyer?.balance).toBe(0);
    expect(updatedSeller?.balance).toBe(100);
  });
});
```

## Test Data Generation

```typescript
// scripts/generate-test-data.ts
import { prisma } from '@repo/db';

async function generateTestData() {
  console.log('Generating test data...');

  // Create 100 users
  const users = await Promise.all(
    Array.from({ length: 100 }, (_, i) =>
      prisma.user.create({
        data: {
          telegramId: BigInt(1000 + i),
          username: `user${i}`,
          firstName: `Test${i}`,
          balance: Math.random() * 1000,
        }
      })
    )
  );

  console.log(`Created ${users.length} users`);

  // Create 500 gifts
  const rarities = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY'];
  const symbols = ['⭐', '🎁', '💎', '🏆', '👑'];

  const gifts = await Promise.all(
    Array.from({ length: 500 }, (_, i) =>
      prisma.gift.create({
        data: {
          ownerId: users[Math.floor(Math.random() * users.length)].id,
          symbol: symbols[Math.floor(Math.random() * symbols.length)],
          model: `MODEL_${i}`,
          background: ['red', 'blue', 'green', 'gold'][Math.floor(Math.random() * 4)],
          rarity: rarities[Math.floor(Math.random() * rarities.length)],
          telegramGiftId: `gift_test_${i}`,
          status: 'IN_INVENTORY',
        }
      })
    )
  );

  console.log(`Created ${gifts.length} gifts`);

  // Create 100 listings
  for (let i = 0; i < 100; i++) {
    const gift = gifts[i];
    await prisma.listing.create({
      data: {
        giftId: gift.id,
        sellerId: gift.ownerId,
        price: Math.random() * 200 + 10,
        status: 'ACTIVE',
      }
    });

    await prisma.gift.update({
      where: { id: gift.id },
      data: { status: 'LISTED' }
    });
  }

  console.log('Created 100 listings');
  console.log('Test data generation complete!');
}

generateTestData();
```

Run it:

```bash
pnpm tsx scripts/generate-test-data.ts
```

## Cleanup

```bash
# Stop all services
docker-compose down

# Remove volumes
docker-compose down -v

# Clean database
docker-compose exec postgres psql -U postgres -d telegram_marketplace -c "TRUNCATE users, gifts, listings, offers, transactions CASCADE;"
```
