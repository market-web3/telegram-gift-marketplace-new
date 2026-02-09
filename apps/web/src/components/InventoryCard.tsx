'use client';

import { useState } from 'react';
import { useAPI } from '@/hooks/useAPI';

interface InventoryCardProps {
  gift: {
    id: string;
    symbol: string;
    model: string;
    background: string;
    rarity: string;
    status: string;
    listing?: {
      id: string;
      price: string;
      status: string;
    };
  };
  onUpdate: () => void;
}

export function InventoryCard({ gift, onUpdate }: InventoryCardProps) {
  const api = useAPI();
  const [loading, setLoading] = useState(false);
  const [showListing, setShowListing] = useState(false);
  const [price, setPrice] = useState('');

  const handleCreateListing = async () => {
    if (loading || !price) return;

    const priceNum = parseFloat(price);
    if (isNaN(priceNum) || priceNum <= 0) {
      alert('Please enter a valid price');
      return;
    }

    try {
      setLoading(true);
      await api.post('/marketplace/listings', {
        giftId: gift.id,
        price: priceNum,
      });
      alert('Gift listed successfully!');
      setShowListing(false);
      setPrice('');
      onUpdate();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to list gift');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelListing = async () => {
    if (loading || !gift.listing) return;

    const confirmed = window.confirm('Cancel this listing?');
    if (!confirmed) return;

    try {
      setLoading(true);
      await api.delete(`/marketplace/listings/${gift.listing.id}`);
      alert('Listing cancelled successfully!');
      onUpdate();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to cancel listing');
    } finally {
      setLoading(false);
    }
  };

  const getRarityColor = (rarity: string) => {
    switch (rarity) {
      case 'LEGENDARY':
        return 'text-yellow-600 bg-yellow-50';
      case 'EPIC':
        return 'text-purple-600 bg-purple-50';
      case 'RARE':
        return 'text-blue-600 bg-blue-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  return (
    <div className="card">
      <div className="mb-3">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-bold text-lg">🎁 {gift.symbol}</h3>
          <span
            className={`text-xs px-2 py-1 rounded ${getRarityColor(
              gift.rarity
            )}`}
          >
            {gift.rarity}
          </span>
        </div>
        <div className="text-sm text-gray-600 space-y-1">
          <div>Model: {gift.model}</div>
          <div>Background: {gift.background}</div>
        </div>
      </div>

      <div className="border-t pt-3">
        {gift.status === 'LISTED' && gift.listing ? (
          <>
            <div className="mb-3 p-2 bg-green-50 border border-green-200 rounded">
              <div className="text-sm text-green-800 font-medium">
                Listed for {gift.listing.price} TON
              </div>
            </div>
            <button
              onClick={handleCancelListing}
              disabled={loading}
              className="w-full btn-danger text-sm disabled:opacity-50"
            >
              {loading ? 'Cancelling...' : 'Cancel Listing'}
            </button>
          </>
        ) : !showListing ? (
          <button
            onClick={() => setShowListing(true)}
            className="w-full btn-primary text-sm"
          >
            List for Sale
          </button>
        ) : (
          <div className="space-y-2">
            <input
              type="number"
              placeholder="Price (TON)"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="input text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleCreateListing}
                disabled={loading}
                className="btn-primary text-sm disabled:opacity-50"
              >
                {loading ? 'Listing...' : 'Confirm'}
              </button>
              <button
                onClick={() => {
                  setShowListing(false);
                  setPrice('');
                }}
                className="btn-secondary text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
