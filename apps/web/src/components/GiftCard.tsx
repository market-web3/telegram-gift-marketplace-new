'use client';

import { useState } from 'react';
import { useAPI } from '@/hooks/useAPI';
import { formatDate } from '@/lib/utils';

interface GiftCardProps {
  listing: {
    id: string;
    price: string;
    createdAt: string;
    gift: {
      id: string;
      symbol: string;
      model: string;
      background: string;
      rarity: string;
      animationUrl?: string;
      animationData?: any;
      dropRate?: string;
      floorPrice?: string;
    };
    seller: {
      id: string;
      username?: string;
      firstName?: string;
    };
  };
  onPurchase: () => void;
}

export function GiftCard({ listing, onPurchase }: GiftCardProps) {
  const api = useAPI();
  const [loading, setLoading] = useState(false);
  const [showOffer, setShowOffer] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');

  const handlePurchase = async () => {
    if (loading) return;

    const confirmed = window.confirm(
      `Purchase this gift for ${listing.price} TON?`
    );

    if (!confirmed) return;

    try {
      setLoading(true);
      await api.post('/marketplace/purchase', {
        listingId: listing.id,
      });
      alert('Gift purchased successfully!');
      onPurchase();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to purchase gift');
    } finally {
      setLoading(false);
    }
  };

  const handleMakeOffer = async () => {
    if (loading || !offerAmount) return;

    const amount = parseFloat(offerAmount);
    if (isNaN(amount) || amount <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    try {
      setLoading(true);
      await api.post('/marketplace/offers', {
        listingId: listing.id,
        amount,
      });
      alert('Offer submitted successfully!');
      setShowOffer(false);
      setOfferAmount('');
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to submit offer');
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
      {listing.gift.animationUrl && (
        <div className="mb-3 aspect-square bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center">
          <video
            src={listing.gift.animationUrl}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <div className="mb-3">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-bold text-lg">🎁 {listing.gift.symbol}</h3>
          <span
            className={`text-xs px-2 py-1 rounded ${getRarityColor(
              listing.gift.rarity
            )}`}
          >
            {listing.gift.rarity}
          </span>
        </div>
        <div className="text-sm text-gray-600 space-y-1">
          <div>Model: {listing.gift.model}</div>
          <div>Background: {listing.gift.background}</div>
          {listing.gift.dropRate && (
            <div>Drop Rate: {listing.gift.dropRate}%</div>
          )}
          {listing.gift.floorPrice && (
            <div>Floor Price: {listing.gift.floorPrice} TON</div>
          )}
        </div>
      </div>

      <div className="border-t pt-3">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-sm text-gray-600">Price</div>
            <div className="text-xl font-bold text-blue-600">
              {listing.price} TON
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-gray-500">Seller</div>
            <div className="text-sm font-medium">
              {listing.seller.username || listing.seller.firstName || 'Anonymous'}
            </div>
          </div>
        </div>

        {!showOffer ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handlePurchase}
              disabled={loading}
              className="btn-primary text-sm disabled:opacity-50"
            >
              {loading ? 'Processing...' : 'Buy Now'}
            </button>
            <button
              onClick={() => setShowOffer(true)}
              className="btn-secondary text-sm"
            >
              Make Offer
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <input
              type="number"
              placeholder="Your offer (TON)"
              value={offerAmount}
              onChange={(e) => setOfferAmount(e.target.value)}
              className="input text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleMakeOffer}
                disabled={loading}
                className="btn-primary text-sm disabled:opacity-50"
              >
                {loading ? 'Submitting...' : 'Submit'}
              </button>
              <button
                onClick={() => {
                  setShowOffer(false);
                  setOfferAmount('');
                }}
                className="btn-secondary text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="mt-2 text-xs text-gray-400 text-center">
          Listed {formatDate(listing.createdAt)}
        </div>
      </div>
    </div>
  );
}
