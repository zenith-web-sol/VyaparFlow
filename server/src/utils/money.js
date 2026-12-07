// Money is stored as integer paise (1 rupee = 100 paise) so we never add
// floating-point numbers like 0.1 + 0.2. Convert only at the edges.

export function toPaise(rupees) {
  const value = Math.round(Number(rupees) * 100);
  if (!Number.isFinite(value)) throw new Error('Invalid amount');
  return value;
}

export function fromPaise(paise) {
  return paise / 100;
}

export function formatINR(paise) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(fromPaise(paise));
}
