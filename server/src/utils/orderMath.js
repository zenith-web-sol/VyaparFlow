// Totals for order lines. Everything is integer paise, and every number here is
// calculated on the server: the client's own arithmetic is only a preview.

// Tax for one line. The rate may have up to 2 decimals (12.5, 18, 0.25), so it is
// converted to hundredths of a percent and the sum is done with BigInt. That keeps
// it exact even for very large lines, and rounds half up to the nearest paisa.
export function taxForLine(lineSubtotal, taxRatePercent) {
  const hundredths = BigInt(Math.round(taxRatePercent * 100));
  return Number((BigInt(lineSubtotal) * hundredths + 5000n) / 10000n);
}

export function computeLine({ quantity, unitCost, taxRate }) {
  const lineSubtotal = quantity * unitCost;
  const taxAmount = taxForLine(lineSubtotal, taxRate);
  return { lineSubtotal, taxAmount, lineTotal: lineSubtotal + taxAmount };
}

export function sumLines(lines) {
  const subtotal = lines.reduce((sum, line) => sum + line.lineSubtotal, 0);
  const taxTotal = lines.reduce((sum, line) => sum + line.taxAmount, 0);
  return { subtotal, taxTotal, total: subtotal + taxTotal };
}
