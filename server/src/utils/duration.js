const UNITS = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };

// "15m" -> 900000, "7d" -> 604800000 (milliseconds)
export function parseDuration(text) {
  const match = /^(\d+)\s*([smhd])$/.exec(String(text).trim());
  if (!match) throw new Error(`Invalid duration "${text}". Use values like 15m, 12h or 7d.`);
  return Number(match[1]) * UNITS[match[2]];
}
