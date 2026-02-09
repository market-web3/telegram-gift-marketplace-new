'use client';

import axios from 'axios';
import { useTelegram } from './useTelegram';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export function useAPI() {
  const { initData } = useTelegram();

  const api = axios.create({
    baseURL: API_URL,
    headers: {
      'Content-Type': 'application/json',
      'X-Telegram-Init-Data': initData,
    },
  });

  return api;
}
