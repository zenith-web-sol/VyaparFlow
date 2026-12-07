// Plain-language names for the reasons the server stores.
export const REASON_LABELS = {
  opening: 'Opening stock',
  received: 'Stock received',
  returned: 'Customer return',
  correction: 'Count correction',
  damaged: 'Damaged',
  expired: 'Expired',
  lost: 'Lost or stolen',
  other: 'Other',
};

// Same lists as the server (server/src/constants/stock.js).
export const REASONS_IN = ['received', 'returned', 'correction', 'other'];
export const REASONS_OUT = ['damaged', 'expired', 'lost', 'correction', 'other'];

export const movementLabel = (movement) => REASON_LABELS[movement.reason] ?? (movement.type === 'opening' ? 'Opening stock' : movement.type === 'purchase' ? 'Purchase received' : movement.type === 'sale' ? 'Sold' : movement.type === 'sale_cancel' ? 'Sale cancelled' : 'Adjustment');
