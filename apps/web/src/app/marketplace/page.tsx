'use client';

import { useState, useEffect } from 'react';
import { useAPI } from '@/hooks/useAPI';
import { GiftCard } from '@/components/GiftCard';
import { FilterBar } from '@/components/FilterBar';
import { Loader } from '@/components/Loader';
import { TabNav } from '@/components/TabNav';

interface Listing {
  id: string;
  price: string;
  status: string;
  createdAt: string;
  gift: {
    id: string;
    symbol: string;
    model: string;
    background: string;
    rarity: string;
  };
  seller: {
    id: string;
    username?: string;
    firstName?: string;
  };
}

export default function MarketplacePage() {
  const api = useAPI();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    symbol: '',
    model: '',
    background: '',
    minPrice: '',
    maxPrice: '',
  });

  const fetchListings = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      
      if (filters.symbol) params.append('symbol', filters.symbol);
      if (filters.model) params.append('model', filters.model);
      if (filters.background) params.append('background', filters.background);
      if (filters.minPrice) params.append('minPrice', filters.minPrice);
      if (filters.maxPrice) params.append('maxPrice', filters.maxPrice);

      const response = await api.get(`/marketplace/listings?${params.toString()}`);
      setListings(response.data.listings);
    } catch (error) {
      console.error('Error fetching listings:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings();
  }, []);

  const handleFilterChange = (newFilters: typeof filters) => {
    setFilters(newFilters);
  };

  const handleApplyFilters = () => {
    fetchListings();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="sticky top-0 z-10 bg-white shadow-sm">
        <TabNav />
        <FilterBar
          filters={filters}
          onChange={handleFilterChange}
          onApply={handleApplyFilters}
        />
      </div>

      <div className="container mx-auto p-4">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">🎁 Marketplace</h1>
          <p className="text-gray-600 mt-1">
            {listings.length} gifts available
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader />
          </div>
        ) : listings.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No gifts found</p>
            <p className="text-gray-400 text-sm mt-2">
              Try adjusting your filters
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {listings.map((listing) => (
              <GiftCard
                key={listing.id}
                listing={listing}
                onPurchase={fetchListings}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
