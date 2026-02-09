# TON Wallet System Documentation

## Overview

The Telegram Gift Marketplace uses a dual high-load wallet system for managing TON deposits and withdrawals:

- **Wallet 1 (Deposit)**: Receives all user deposits
- **Wallet 2 (Withdrawal)**: Handles all user withdrawals

## Architecture

### High-Load Wallet System

The system uses two separate high-load wallets to manage the flow of TON:

1. **Deposit Wallet**
   - Receives all incoming TON from users
   - Maximum balance: 50,000 TON
   - When balance exceeds 50,000 TON, manual transfer to withdrawal wallet is required
   - Purpose: Isolate incoming funds for security

2. **Withdrawal Wallet**
   - Stores funds for user withdrawals
   - No maximum balance limit
   - Receives transfers from deposit wallet when it reaches capacity
   - Purpose: Fulfill user withdrawal requests

### Wallet Monitor Service

The wallet monitor service runs continuously and performs:

1. **Balance Synchronization** (every 30 seconds by default)
   - Fetches current balance from TON blockchain
   - Updates database records
   - Monitors for threshold violations

2. **Deposit Confirmation**
   - Verifies pending deposit transactions
   - Confirms transactions on-chain
   - Credits user virtual balances

3. **Threshold Monitoring**
   - Alerts when deposit wallet exceeds 50,000 TON
   - Notifies administrators for manual transfer

## Configuration

### Environment Variables

```bash
# Deposit wallet address
DEPOSIT_WALLET_ADDRESS=EQD...

# Withdrawal wallet address
WITHDRAWAL_WALLET_ADDRESS=EQD...

# TON API configuration
TON_API_ENDPOINT=https://toncenter.com/api/v2/jsonRPC
TON_API_KEY=your_api_key

# Monitoring interval (milliseconds)
WALLET_MONITOR_INTERVAL=30000
```

## User Flow

### Depositing TON

1. User connects TON wallet via TON Connect
2. User enters deposit amount
3. Transaction sent to deposit wallet address
4. Wallet monitor detects and confirms transaction
5. User's virtual balance is credited

### Withdrawing TON

1. User enters withdrawal amount and destination address
2. System validates user balance
3. Virtual balance is deducted immediately
4. Withdrawal request created with PENDING status
5. Administrator processes withdrawal from withdrawal wallet
6. Transaction hash recorded, status updated to COMPLETED

## API Endpoints

### Wallet Management

#### GET `/api/wallet/info`
Get information about deposit and withdrawal wallets

**Response:**
```json
{
  "depositWallet": {
    "address": "EQD...",
    "balance": "12345.678",
    "maxBalance": "50000.0"
  },
  "withdrawalWallet": {
    "address": "EQD...",
    "balance": "98765.432"
  }
}
```

#### POST `/api/wallet/connect`
Connect user's TON wallet

**Request:**
```json
{
  "walletAddress": "EQD..."
}
```

#### POST `/api/wallet/disconnect`
Disconnect user's TON wallet

#### POST `/api/wallet/deposit`
Process a deposit transaction

**Request:**
```json
{
  "amount": "100.5",
  "txHash": "abc123..."
}
```

#### POST `/api/wallet/withdraw`
Request a withdrawal

**Request:**
```json
{
  "amount": "50.25",
  "toAddress": "EQD..."
}
```

#### GET `/api/wallet/transactions`
Get user's wallet transaction history

**Response:**
```json
{
  "transactions": [
    {
      "id": "tx_123",
      "type": "DEPOSIT",
      "amount": "100.5",
      "status": "COMPLETED",
      "txHash": "abc123...",
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ]
}
```

## Database Schema

### HighLoadWallet

```prisma
model HighLoadWallet {
  id              String   @id @default(cuid())
  address         String   @unique
  type            WalletType (DEPOSIT | WITHDRAWAL)
  balance         Decimal
  maxBalance      Decimal?
  isActive        Boolean
  lastSyncedAt    DateTime
  createdAt       DateTime
  updatedAt       DateTime
}
```

### WalletTransaction

```prisma
model WalletTransaction {
  id              String   @id @default(cuid())
  userId          String
  walletId        String
  amount          Decimal
  txHash          String?
  type            WalletTransactionType
  status          WalletTransactionStatus
  fromAddress     String?
  toAddress       String?
  comment         String?
  metadata        Json?
  createdAt       DateTime
  processedAt     DateTime?
  confirmedAt     DateTime?
}
```

## Gift Animation System

### Gift Properties

Each gift includes:

- **symbol**: Star count or identifier
- **model**: Gift model/type ID
- **background**: Background style
- **rarity**: COMMON, RARE, EPIC, LEGENDARY
- **animationUrl**: URL to .json animation file
- **animationData**: JSON animation data (Lottie/Telegram format)
- **dropRate**: Percentage chance of obtaining (0.5% - 25%)
- **floorPrice**: Minimum market price in TON

### Rarity System

| Rarity    | Drop Rate | Floor Price | Star Count |
|-----------|-----------|-------------|------------|
| COMMON    | 25.0%     | 10 TON      | < 100      |
| RARE      | 8.0%      | 50 TON      | 100-499    |
| EPIC      | 2.0%      | 250 TON     | 500-999    |
| LEGENDARY | 0.5%      | 1000 TON    | 1000+      |

### Animation Display

Gifts are displayed with their .json animations:
- Supports Lottie animation format
- Auto-play on card display
- Looping animations
- Fallback to static display if animation unavailable

## Security Considerations

### Deposit Wallet

- Monitor for unusual transaction patterns
- Automatic alerts when approaching 50,000 TON
- Manual transfer requirement prevents automated large fund movements

### Withdrawal Wallet

- All withdrawals require administrator approval
- Transaction verification before processing
- Rate limiting on withdrawal requests
- Minimum withdrawal amounts to prevent spam

### Virtual Balance System

- User balances stored in database
- Separate from on-chain balances
- Allows instant marketplace transactions
- Reconciliation with actual wallet balances

## Monitoring & Alerts

### Console Alerts

When deposit wallet exceeds threshold:

```
================================================================================
ADMIN NOTIFICATION: WALLET TRANSFER REQUIRED
================================================================================
Deposit Wallet: EQD...
Current Balance: 52,345.678 TON
Threshold: 50,000 TON
Action Required: Transfer excess funds to withdrawal wallet
================================================================================
```

### Recommended Actions

1. Verify deposit wallet balance on blockchain
2. Calculate amount to transfer (balance - safe buffer)
3. Execute transfer to withdrawal wallet
4. Update wallet balances in system
5. Monitor for confirmation

## Best Practices

1. **Regular Monitoring**: Check wallet monitor logs daily
2. **Balance Management**: Transfer from deposit to withdrawal wallet before reaching limit
3. **Transaction Verification**: Always verify transaction hashes on-chain
4. **User Communication**: Notify users of expected processing times
5. **Backup Procedures**: Maintain secure backups of wallet keys
6. **Rate Limiting**: Implement rate limits on deposits and withdrawals
7. **KYC/AML**: Consider compliance requirements for large transactions

## Troubleshooting

### Deposit Not Credited

1. Check transaction on blockchain explorer
2. Verify transaction sent to correct deposit wallet
3. Check wallet monitor logs for errors
4. Manually confirm transaction if needed:
   ```
   POST /api/wallet/deposit/confirm
   { "transactionId": "tx_123" }
   ```

### Withdrawal Stuck

1. Check withdrawal transaction status in database
2. Verify withdrawal wallet has sufficient balance
3. Process withdrawal manually if needed:
   ```
   POST /api/wallet/withdraw/confirm
   { "transactionId": "tx_123", "txHash": "abc..." }
   ```

### Balance Mismatch

1. Run wallet balance sync
2. Compare database balances with on-chain balances
3. Investigate transaction history for discrepancies
4. Contact support if issue persists

## Future Enhancements

- Automated transfers between wallets using smart contracts
- Multi-signature wallet support
- Real-time balance updates via WebSocket
- Advanced fraud detection
- Automated withdrawal processing for trusted users
- Support for multiple cryptocurrencies
