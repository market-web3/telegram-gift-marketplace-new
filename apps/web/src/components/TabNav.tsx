'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { clsx } from 'clsx';

export function TabNav() {
  const pathname = usePathname();

  const tabs = [
    { name: 'Marketplace', path: '/marketplace', icon: '🏪' },
    { name: 'Inventory', path: '/inventory', icon: '📦' },
    { name: 'Wallet', path: '/wallet', icon: '💼' },
    { name: 'Activity', path: '/activity', icon: '📊' },
  ];

  return (
    <nav className="flex border-b border-gray-200">
      {tabs.map((tab) => (
        <Link
          key={tab.path}
          href={tab.path}
          className={clsx(
            'flex-1 px-4 py-3 text-center font-medium transition-colors',
            pathname === tab.path
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          )}
        >
          <span className="mr-2">{tab.icon}</span>
          {tab.name}
        </Link>
      ))}
    </nav>
  );
}
