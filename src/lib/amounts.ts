export const UNIT = 10_000_000n;
export const short = (id: string) =>
  id.length > 14 ? `${id.slice(0, 6)}...${id.slice(-5)}` : id;

export function units(value: bigint, decimals = 7, precision = 4) {
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const fraction = value % base;
  if (!fraction) return whole.toString();
  const digits = fraction
    .toString()
    .padStart(decimals, "0")
    .slice(0, precision)
    .replace(/0+$/, "");
  return digits ? `${whole}.${digits}` : whole.toString();
}

export function parseUnits(value: string) {
  const trimmed = value.trim();
  if (!trimmed || !/^\d*(\.\d*)?$/.test(trimmed)) return 0n;
  const [whole = "0", fraction = ""] = trimmed.split(".");
  if (fraction.length > 7) throw new Error("Use no more than 7 decimal places");
  return BigInt(whole || "0") * UNIT + BigInt(fraction.padEnd(7, "0") || "0");
}

export function exactUnits(value: bigint, decimals = 7) {
  return units(value, decimals, decimals);
}
