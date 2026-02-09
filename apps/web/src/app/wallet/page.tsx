'use client';

import { useState, useEffect } from 'react';
import { useAPI } from '@/hooks/useAPI';
import { TabNav } from '@/components/TabNav';
import { Loader } from '@/components/Loader';
import { TonConnectButton, useTonAddress, useTonConnectUI } from '@tonconnect/ui-react';

interface WalletInfo {
  depositWallet: {
    address: string;
    balance: string;
    maxBalance: string;
  } | null;
  withdrawalWallet: {
    address: string;
    balance: string;
  } | null;
}

interface WalletTransaction {
  id: string;
  amount: string;
  type: string;
  status: string;
  txHash?: string;
  fromAddress?: string;
  toAddress?: string;
  createdAt: string;
}

export default function WalletPage() {
  const api = useAPI();
  const [loading, setLoading] = useState(true);
  const [walletInfo, setWalletInfo] = useState<WalletInfo | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [depositAmount, setDepositAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawAddress, setWithdrawAddress] = useState('');
  const [processing, setProcessing] = useState(false);
  const [balance, setBalance] = useState('0');

  const userFriendlyAddress = useTonAddress();
  const [tonConnectUI] = useTonConnectUI();

  useEffect(() => {
    fetchWalletInfo();
    fetchTransactions();
    fetchBalance();
  }, []);

  const fetchWalletInfo = async () => {
    try {
      const response = await api.get('/wallet/info');
      setWalletInfo(response.data);
    } catch (error) {
      console.error('Error fetching wallet info:', error);
    }
  };

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const response = await api.get('/wallet/transactions');
      setTransactions(response.data.transactions);
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBalance = async () => {
    try {
      const response = await api.get('/user/balance');
      setBalance(response.data.balance);
    } catch (error) {
      console.error('Error fetching balance:', error);
    }
  };

  const handleDeposit = async () => {
    if (!depositAmount || parseFloat(depositAmount) <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    if (!userFriendlyAddress) {
      alert('Please connect your TON wallet first');
      return;
    }

    try {
      setProcessing(true);

      const amountNano = (parseFloat(depositAmount) * 1e9).toString();

      const transaction = {
        validUntil: Math.floor(Date.now() / 1000) + 600,
        messages: [
          {
            address: walletInfo?.depositWallet?.address || '',
            amount: amountNano,
          },
        ],
      };

      await tonConnectUI.sendTransaction(transaction);

      await api.post('/wallet/deposit', {
        amount: depositAmount,
      });

      alert('Deposit initiated! Your balance will be updated once confirmed.');
      setDepositAmount('');
      fetchTransactions();
      fetchBalance();
    } catch (error: any) {
      console.error('Error processing deposit:', error);
      alert(error.message || 'Failed to process deposit');
    } finally {
      setProcessing(false);
    }
  };

  const handleWithdraw = async () => {
    if (!withdrawAmount || parseFloat(withdrawAmount) <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    if (!withdrawAddress) {
      alert('Please enter a withdrawal address');
      return;
    }

    if (parseFloat(withdrawAmount) > parseFloat(balance)) {
      alert('Insufficient balance');
      return;
    }

    try {
      setProcessing(true);

      await api.post('/wallet/withdraw', {
        amount: withdrawAmount,
        toAddress: withdrawAddress,
      });

      alert('Withdrawal requested! It will be processed shortly.');
      setWithdrawAmount('');
      setWithdrawAddress('');
      fetchTransactions();
      fetchBalance();
    } catch (error: any) {
      console.error('Error processing withdrawal:', error);
      alert(error.message || 'Failed to process withdrawal');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="sticky top-0 z-10 bg-white shadow-sm">
        <TabNav />
      </div>

      <div className="container mx-auto p-4 space-y-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h1 className="text-2xl font-bold mb-4">💼 Wallet</h1>
          
          <div className="mb-6">
            <div className="text-sm text-gray-600 mb-2">Your Balance</div>
            <div className="text-3xl font-bold text-blue-600">{balance} TON</div>
          </div>

          <div className="mb-4">
            <div className="text-sm text-gray-600 mb-2">Connect TON Wallet</div>
            <TonConnectButton />
          </div>

          {userFriendlyAddress && (
            <div className="text-sm text-gray-600">
              Connected: {userFriendlyAddress.slice(0, 8)}...{userFriendlyAddress.slice(-6)}
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold mb-4">💰 Deposit TON</h2>
          
          {walletInfo?.depositWallet && (
            <div className="mb-4 p-3 bg-blue-50 rounded-lg">
              <div className="text-sm text-gray-600 mb-1">Deposit Address:</div>
              <div className="font-mono text-xs break-all">
                {walletInfo.depositWallet.address}
              </div>
              <div className="text-sm text-gray-600 mt-2">
                Balance: {walletInfo.depositWallet.balance} TON
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Amount (TON)
              </label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                placeholder="Enter amount"
                disabled={processing}
              />
            </div>

            <button
              onClick={handleDeposit}
              disabled={processing || !userFriendlyAddress}
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {processing ? 'Processing...' : 'Deposit'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold mb-4">💸 Withdraw TON</h2>
          
          {walletInfo?.withdrawalWallet && (
            <div className="mb-4 p-3 bg-green-50 rounded-lg">
              <div className="text-sm text-gray-600 mb-1">Withdrawal Wallet:</div>
              <div className="font-mono text-xs break-all">
                {walletInfo.withdrawalWallet.address}
              </div>
              <div className="text-sm text-gray-600 mt-2">
                Balance: {walletInfo.withdrawalWallet.balance} TON
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Amount (TON)
              </label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder="Enter amount"
                disabled={processing}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Withdrawal Address
              </label>
              <input
                type="text"
                className="input"
                value={withdrawAddress}
                onChange={(e) => setWithdrawAddress(e.target.value)}
                placeholder="EQD..."
                disabled={processing}
              />
            </div>

            <button
              onClick={handleWithdraw}
              disabled={processing}
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {processing ? 'Processing...' : 'Withdraw'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold mb-4">📜 Transaction History</h2>

          {loading ? (
            <div className="flex justify-center py-8">
              <Loader />
            </div>
          ) : transactions.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No transactions yet</p>
          ) : (
            <div className="space-y-2">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <div className="font-semibold">
                        {tx.type === 'DEPOSIT' ? '💰 Deposit' : '💸 Withdrawal'}
                      </div>
                      <div className="text-sm text-gray-600">
                        {new Date(tx.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">
                        {tx.type === 'DEPOSIT' ? '+' : '-'}{tx.amount} TON
                      </div>
                      <div className={`text-xs font-semibold ${
                        tx.status === 'COMPLETED' ? 'text-green-600' :
                        tx.status === 'PENDING' ? 'text-yellow-600' :
                        tx.status === 'FAILED' ? 'text-red-600' :
                        'text-gray-600'
                      }`}>
                        {tx.status}
                      </div>
                    </div>
                  </div>
                  
                  {tx.txHash && (
                    <div className="text-xs text-gray-500 font-mono">
                      TX: {tx.txHash.slice(0, 16)}...
                    </div>
                  )}
                  
                  {tx.toAddress && (
                    <div className="text-xs text-gray-500">
                      To: {tx.toAddress.slice(0, 8)}...{tx.toAddress.slice(-6)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
