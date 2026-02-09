'use client';

import { useEffect, useState } from 'react';

interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export function useTelegram() {
  const [isReady, setIsReady] = useState(false);
  const [user, setUser] = useState<TelegramUser | null>(null);
  const [initData, setInitData] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.Telegram?.WebApp) {
      const tg = window.Telegram.WebApp;
      setIsReady(true);
      setUser(tg.initDataUnsafe.user || null);
      setInitData(tg.initData);
    } else {
      setIsReady(true);
    }
  }, []);

  return {
    isReady,
    user,
    initData,
    webApp: typeof window !== 'undefined' ? window.Telegram?.WebApp : null,
  };
}
