'use client';

import { useState, useEffect } from 'react';
import { useAPI } from '@/hooks/useAPI';
import { TransactionItem } from '@/components/TransactionItem';
import { Loader } from '@/components/Loader';
import { TabNav } from '@/components/TabNav';

interface Transaction {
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
}

export default function ActivityPage() {
  const api = useAPI();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTransactions = async () => {
      try {
        setLoading(true);
        const response = await api.get('/user/transactions');
        setTransactions(response.data.transactions);
      } catch (error) {
        console.error('Error fetching transactions:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchTransactions();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="sticky top-0 z-10 bg-white shadow-sm">
        <TabNav />
      </div>

      <div className="container mx-auto p-4">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">📊 Activity Log</h1>
          <p className="text-gray-600 mt-1">
            Your transaction history
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader />
          </div>
        ) : transactions.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No transactions yet</p>
            <p className="text-gray-400 text-sm mt-2">
              Your activity will appear here
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {transactions.map((transaction) => (
              <TransactionItem
                key={transaction.id}
                transaction={transaction}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
