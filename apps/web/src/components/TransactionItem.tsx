'use client';

import { formatDate } from '@/lib/utils';

interface TransactionItemProps {
  transaction: {
    id: string;
    type: string;
    amount: string;
    status: string;
    description: string;
    createdAt: string;
    fromUser?: {
      id: string;
      username?: string;
      firstName?: string;
    };
    toUser?: {
      id: string;
      username?: string;
      firstName?: string;
    };
    gift?: {
      id: string;
      symbol: string;
      model: string;
    };
  };
}

export function TransactionItem({ transaction }: TransactionItemProps) {
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'DEPOSIT':
        return '📥';
      case 'WITHDRAWAL':
        return '📤';
      case 'PURCHASE':
        return '🛒';
      case 'SALE':
        return '💰';
      case 'OFFER_PAYMENT':
        return '🤝';
      case 'OFFER_REFUND':
        return '↩️';
      default:
        return '📋';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'DEPOSIT':
      case 'SALE':
      case 'OFFER_REFUND':
        return 'text-green-600';
      case 'WITHDRAWAL':
      case 'PURCHASE':
      case 'OFFER_PAYMENT':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  const getAmountPrefix = (type: string) => {
    switch (type) {
      case 'DEPOSIT':
      case 'SALE':
      case 'OFFER_REFUND':
        return '+';
      case 'WITHDRAWAL':
      case 'PURCHASE':
      case 'OFFER_PAYMENT':
        return '-';
      default:
        return '';
    }
  };

  return (
    <div className="card">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl">{getTypeIcon(transaction.type)}</span>
            <div>
              <div className="font-semibold">
                {transaction.type.replace('_', ' ')}
              </div>
              <div className="text-sm text-gray-500">
                {formatDate(transaction.createdAt)}
              </div>
            </div>
          </div>
          {transaction.description && (
            <div className="text-sm text-gray-600 mt-2">
              {transaction.description}
            </div>
          )}
          {transaction.gift && (
            <div className="text-sm text-gray-500 mt-1">
              Gift: {transaction.gift.symbol}
            </div>
          )}
        </div>
        <div className="text-right">
          <div className={`text-lg font-bold ${getTypeColor(transaction.type)}`}>
            {getAmountPrefix(transaction.type)}
            {transaction.amount} TON
          </div>
          <div
            className={`text-xs px-2 py-1 rounded mt-1 ${
              transaction.status === 'COMPLETED'
                ? 'bg-green-100 text-green-700'
                : transaction.status === 'FAILED'
                ? 'bg-red-100 text-red-700'
                : 'bg-yellow-100 text-yellow-700'
            }`}
          >
            {transaction.status}
          </div>
        </div>
      </div>
    </div>
  );
}
