// Why stock changed: opening stock, a manual adjustment, goods received from a
// supplier, a sale (stock out), or a cancelled sale (stock back in).
export const MOVEMENT_TYPES = Object.freeze({
  OPENING: 'opening',
  ADJUSTMENT: 'adjustment',
  PURCHASE: 'purchase',
  SALE: 'sale',
  SALE_CANCEL: 'sale_cancel',
});
export const MOVEMENT_TYPE_VALUES = Object.values(MOVEMENT_TYPES);

// Reasons a person can pick for a manual adjustment, by direction.
export const REASONS_IN = ['received', 'returned', 'correction', 'other'];
export const REASONS_OUT = ['damaged', 'expired', 'lost', 'correction', 'other'];
export const ALL_REASONS = [...new Set([...REASONS_IN, ...REASONS_OUT, 'opening'])];

export const MAX_STOCK = 1_000_000_000;
