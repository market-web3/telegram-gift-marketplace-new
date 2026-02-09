'use client';

import { useEffect, useState } from 'react';
import { TonConnectUIProvider } from '@tonconnect/ui-react';

declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        ready: () => void;
        expand: () => void;
        initData: string;
        initDataUnsafe: {
          user?: {
            id: number;
            first_name: string;
            last_name?: string;
            username?: string;
            language_code?: string;
          };
        };
        themeParams: Record<string, string>;
        MainButton: {
          text: string;
          color: string;
          textColor: string;
          isVisible: boolean;
          isActive: boolean;
          show: () => void;
          hide: () => void;
          enable: () => void;
          disable: () => void;
          onClick: (fn: () => void) => void;
          offClick: (fn: () => void) => void;
        };
        BackButton: {
          isVisible: boolean;
          show: () => void;
          hide: () => void;
          onClick: (fn: () => void) => void;
          offClick: (fn: () => void) => void;
        };
      };
    };
  }
}

export function TelegramProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const initTelegram = () => {
      if (window.Telegram?.WebApp) {
        const tg = window.Telegram.WebApp;
        tg.ready();
        tg.expand();

        if (tg.themeParams) {
          Object.entries(tg.themeParams).forEach(([key, value]) => {
            document.documentElement.style.setProperty(`--tg-theme-${key.replace(/_/g, '-')}`, value);
          });
        }

        setIsReady(true);
      } else {
        setIsReady(true);
      }
    };

    if (typeof window !== 'undefined') {
      if (document.readyState === 'complete') {
        initTelegram();
      } else {
        window.addEventListener('load', initTelegram);
        return () => window.removeEventListener('load', initTelegram);
      }
    }
  }, []);

  return (
    <TonConnectUIProvider
      manifestUrl={`${process.env.NEXT_PUBLIC_API_URL?.replace('/api', '')}/tonconnect-manifest.json`}
    >
      {children}
    </TonConnectUIProvider>
  );
}
