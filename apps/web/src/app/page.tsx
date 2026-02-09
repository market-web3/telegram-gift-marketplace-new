'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTelegram } from '@/hooks/useTelegram';
import { Loader } from '@/components/Loader';

export default function Home() {
  const { isReady, user } = useTelegram();
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isReady) {
      setLoading(false);
      router.push('/marketplace');
    }
  }, [isReady, router]);

  if (loading || !isReady) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-4">Telegram Gift Marketplace</h1>
        <p className="text-gray-600 mb-4">
          Welcome, {user?.first_name || 'Guest'}!
        </p>
      </div>
    </div>
  );
}
