# API Documentation

## Authentication

All API endpoints require Telegram authentication via the `X-Telegram-Init-Data` header.

```typescript
headers: {
  'X-Telegram-Init-Data': window.Telegram.WebApp.initData
}
```

## Base URL

```
http://localhost:3001/api
```

## Endpoints

### User Endpoints

#### Get Current User

```http
GET /api/user/me
```

**Response:**
```json
{
  "user": {
    "id": "clx123456",
    "telegramId": 123456789,
    "username": "johndoe",
    "firstName": "John",
    "lastName": "Doe",
    "balance": "1000.00",
    "createdAt": "2024-01-01T00:00:00Z",
    "_count": {
      "gifts": 5,
      "listings": 2
    }
  }
}
```

#### Get User Inventory

```http
GET /api/user/inventory
```

**Response:**
```json
{
  "gifts": [
    {
      "id": "clx123456",
      "symbol": "⭐",
      "model": "STAR_1000",
      "background": "blue",
      "rarity": "LEGENDARY",
      "status": "IN_INVENTORY",
      "listing": null
    }
  ]
}
```

#### Get Transaction History

```http
GET /api/user/transactions
```

**Response:**
```json
{
  "transactions": [
    {
      "id": "clx123456",
      "type": "PURCHASE",
      "amount": "100.00",
      "status": "COMPLETED",
      "description": "Purchase of gift ⭐",
      "createdAt": "2024-01-01T00:00:00Z",
      "gift": {
        "id": "clx123",
        "symbol": "⭐",
        "model": "STAR_1000"
      }
    }
  ]
}
```

#### Get Balance

```http
GET /api/user/balance
```

**Response:**
```json
{
  "balance": "1000.00"
}
```

### Marketplace Endpoints

#### List Marketplace Gifts

```http
GET /api/marketplace/listings?symbol=⭐&minPrice=50&maxPrice=200
```

**Query Parameters:**
- `symbol` (optional): Filter by gift symbol
- `model` (optional): Filter by gift model
- `background` (optional): Filter by background color
- `minPrice` (optional): Minimum price
- `maxPrice` (optional): Maximum price

**Response:**
```json
{
  "listings": [
    {
      "id": "clx123456",
      "price": "100.00",
      "status": "ACTIVE",
      "createdAt": "2024-01-01T00:00:00Z",
      "gift": {
        "id": "clx123",
        "symbol": "⭐",
        "model": "STAR_1000",
        "background": "blue",
        "rarity": "LEGENDARY"
      },
      "seller": {
        "id": "clx456",
        "username": "seller123",
        "firstName": "John"
      }
    }
  ]
}
```

#### Get Listing Details

```http
GET /api/marketplace/listings/:id
```

**Response:**
```json
{
  "listing": {
    "id": "clx123456",
    "price": "100.00",
    "status": "ACTIVE",
    "createdAt": "2024-01-01T00:00:00Z",
    "gift": {
      "id": "clx123",
      "symbol": "⭐",
      "model": "STAR_1000",
      "background": "blue",
      "rarity": "LEGENDARY"
    },
    "seller": {
      "id": "clx456",
      "username": "seller123",
      "firstName": "John"
    },
    "offers": [
      {
        "id": "clx789",
        "amount": "80.00",
        "status": "PENDING",
        "createdAt": "2024-01-01T00:00:00Z"
      }
    ]
  }
}
```

#### Create Listing

```http
POST /api/marketplace/listings
```

**Request Body:**
```json
{
  "giftId": "clx123456",
  "price": 100
}
```

**Response:**
```json
{
  "listing": {
    "id": "clx789012",
    "giftId": "clx123456",
    "price": "100.00",
    "status": "ACTIVE",
    "createdAt": "2024-01-01T00:00:00Z"
  }
}
```

#### Cancel Listing

```http
DELETE /api/marketplace/listings/:id
```

**Response:**
```json
{
  "listing": {
    "id": "clx123456",
    "status": "CANCELLED"
  }
}
```

#### Purchase Gift

```http
POST /api/marketplace/purchase
```

**Request Body:**
```json
{
  "listingId": "clx123456"
}
```

**Response:**
```json
{
  "success": true,
  "transaction": {
    "id": "clx789012",
    "amount": "100.00",
    "type": "PURCHASE",
    "status": "COMPLETED"
  },
  "gift": {
    "id": "clx123",
    "symbol": "⭐",
    "model": "STAR_1000"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Insufficient balance, listing not active, etc.
- `404 Not Found`: Listing not found

#### Create Offer

```http
POST /api/marketplace/offers
```

**Request Body:**
```json
{
  "listingId": "clx123456",
  "amount": 80
}
```

**Response:**
```json
{
  "offer": {
    "id": "clx789012",
    "listingId": "clx123456",
    "amount": "80.00",
    "status": "PENDING",
    "createdAt": "2024-01-01T00:00:00Z"
  }
}
```

#### Accept Offer

```http
POST /api/marketplace/offers/:id/accept
```

**Response:**
```json
{
  "success": true,
  "offer": {
    "id": "clx789012",
    "status": "ACCEPTED",
    "respondedAt": "2024-01-01T00:00:00Z"
  }
}
```

#### Reject Offer

```http
POST /api/marketplace/offers/:id/reject
```

**Response:**
```json
{
  "offer": {
    "id": "clx789012",
    "status": "REJECTED",
    "respondedAt": "2024-01-01T00:00:00Z"
  }
}
```

#### Get Received Offers

```http
GET /api/marketplace/offers/received
```

**Response:**
```json
{
  "offers": [
    {
      "id": "clx789012",
      "amount": "80.00",
      "status": "PENDING",
      "createdAt": "2024-01-01T00:00:00Z",
      "listing": {
        "id": "clx123",
        "price": "100.00",
        "gift": {
          "symbol": "⭐",
          "model": "STAR_1000"
        }
      },
      "buyer": {
        "username": "buyer123",
        "firstName": "Jane"
      }
    }
  ]
}
```

#### Get Sent Offers

```http
GET /api/marketplace/offers/sent
```

**Response:**
```json
{
  "offers": [
    {
      "id": "clx789012",
      "amount": "80.00",
      "status": "PENDING",
      "createdAt": "2024-01-01T00:00:00Z",
      "listing": {
        "id": "clx123",
        "price": "100.00",
        "gift": {
          "symbol": "⭐",
          "model": "STAR_1000"
        }
      },
      "seller": {
        "username": "seller123",
        "firstName": "John"
      }
    }
  ]
}
```

## Error Handling

All errors follow this format:

```json
{
  "error": "Error message here"
}
```

### Common Error Codes

- `400 Bad Request`: Invalid input or business logic violation
- `401 Unauthorized`: Missing or invalid Telegram authentication
- `404 Not Found`: Resource not found
- `500 Internal Server Error`: Server error

## Rate Limiting

Currently no rate limiting is implemented. Consider adding rate limiting in production:

```typescript
import rateLimit from '@fastify/rate-limit';

await fastify.register(rateLimit, {
  max: 100,
  timeWindow: '1 minute'
});
```

## Concurrency Safety

All purchase and offer operations use:
- Database row-level locking (`SELECT ... FOR UPDATE`)
- Serializable transaction isolation
- Redis distributed locks for additional safety

This prevents:
- Double-spending
- Race conditions
- Phantom reads
- Lost updates
