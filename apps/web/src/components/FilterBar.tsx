'use client';

import { useState } from 'react';

interface FilterBarProps {
  filters: {
    symbol: string;
    model: string;
    background: string;
    minPrice: string;
    maxPrice: string;
  };
  onChange: (filters: any) => void;
  onApply: () => void;
}

export function FilterBar({ filters, onChange, onApply }: FilterBarProps) {
  const [expanded, setExpanded] = useState(false);

  const handleChange = (key: string, value: string) => {
    onChange({ ...filters, [key]: value });
  };

  return (
    <div className="border-t border-gray-200 bg-white">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-4 py-3 flex items-center justify-between text-sm font-medium text-gray-700 hover:bg-gray-50"
      >
        <span>🔍 Filters</span>
        <span className="text-gray-400">{expanded ? '▼' : '▶'}</span>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Symbol"
              value={filters.symbol}
              onChange={(e) => handleChange('symbol', e.target.value)}
              className="input text-sm"
            />
            <input
              type="text"
              placeholder="Model"
              value={filters.model}
              onChange={(e) => handleChange('model', e.target.value)}
              className="input text-sm"
            />
          </div>

          <input
            type="text"
            placeholder="Background"
            value={filters.background}
            onChange={(e) => handleChange('background', e.target.value)}
            className="input text-sm"
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              placeholder="Min Price"
              value={filters.minPrice}
              onChange={(e) => handleChange('minPrice', e.target.value)}
              className="input text-sm"
            />
            <input
              type="number"
              placeholder="Max Price"
              value={filters.maxPrice}
              onChange={(e) => handleChange('maxPrice', e.target.value)}
              className="input text-sm"
            />
          </div>

          <button
            onClick={onApply}
            className="w-full btn-primary text-sm"
          >
            Apply Filters
          </button>
        </div>
      )}
    </div>
  );
}
