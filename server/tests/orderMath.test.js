import { describe, it, expect } from 'vitest';
import { taxForLine, computeLine, sumLines } from '../src/utils/orderMath.js';

describe('order math (integer paise)', () => {
  it('calculates tax and rounds half up to the nearest paisa', () => {
    expect(taxForLine(10000, 18)).toBe(1800);
    expect(taxForLine(999, 5)).toBe(50); // 49.95
    expect(taxForLine(1, 50)).toBe(1); // 0.5 rounds up
    expect(taxForLine(12345, 12.5)).toBe(1543); // 1543.125
    expect(taxForLine(12345, 0)).toBe(0);
    expect(taxForLine(0, 18)).toBe(0);
  });

  it('stays exact for very large lines', () => {
    expect(taxForLine(1_000_000_000_000_000, 18)).toBe(180_000_000_000_000);
  });

  it('computes a line and a whole order', () => {
    const a = computeLine({ quantity: 10, unitCost: 10000, taxRate: 18 });
    expect(a).toEqual({ lineSubtotal: 100000, taxAmount: 18000, lineTotal: 118000 });
    const b = computeLine({ quantity: 3, unitCost: 999, taxRate: 5 });
    expect(b).toEqual({ lineSubtotal: 2997, taxAmount: 150, lineTotal: 3147 }); // 149.85 -> 150
    expect(sumLines([a, b])).toEqual({ subtotal: 102997, taxTotal: 18150, total: 121147 });
  });
});
