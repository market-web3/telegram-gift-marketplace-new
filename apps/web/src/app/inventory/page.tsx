'use client';

import { useState, useEffect } from 'react';
import { useAPI } from '@/hooks/useAPI';
import { InventoryCard } from '@/components/InventoryCard';
import { Loader } from '@/components/Loader';
import { TabNav } from '@/components/TabNav';

interface Gift {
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
}

export default function InventoryPage() {
  const api = useAPI();
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchInventory = async () => {
    try {
      setLoading(true);
      const response = await api.get('/user/inventory');
      setGifts(response.data.gifts);
    } catch (error) {
      console.error('Error fetching inventory:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const inInventory = gifts.filter((g) => g.status === 'IN_INVENTORY');
  const listed = gifts.filter((g) => g.status === 'LISTED');

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="sticky top-0 z-10 bg-white shadow-sm">
        <TabNav />
      </div>

      <div className="container mx-auto p-4">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">📦 My Inventory</h1>
          <p className="text-gray-600 mt-1">
            {inInventory.length} in inventory, {listed.length} listed
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader />
          </div>
        ) : gifts.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No gifts yet</p>
            <p className="text-gray-400 text-sm mt-2">
              Send gifts to the bot to get started
            </p>
          </div>
        ) : (
          <>
            {inInventory.length > 0 && (
              <div className="mb-8">
                <h2 className="text-lg font-semibold mb-4">In Inventory</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {inInventory.map((gift) => (
                    <InventoryCard
                      key={gift.id}
                      gift={gift}
                      onUpdate={fetchInventory}
                    />
                  ))}
                </div>
              </div>
            )}

            {listed.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold mb-4">Listed for Sale</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {listed.map((gift) => (
                    <InventoryCard
                      key={gift.id}
                      gift={gift}
                      onUpdate={fetchInventory}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
