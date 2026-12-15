import React from 'react';

export default function AvailabilityBadge({ availability, stockQty }) {
  if (availability === 'OUT_OF_STOCK' || Number(stockQty) <= 0) {
    return (
      <span className="inline-flex whitespace-nowrap items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-600/20">
        Out of Stock
      </span>
    );
  }
  if (availability === 'LOW_STOCK') {
    return (
      <span className="inline-flex whitespace-nowrap items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-600/20">
        Low Stock ({stockQty} left)
      </span>
    );
  }
  return (
    <span className="inline-flex whitespace-nowrap items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
      In Stock ({stockQty})
    </span>
  );
}
