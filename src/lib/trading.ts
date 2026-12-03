import { minAmountOut } from "@permitswap/sdk";

export const SLIPPAGE_BPS = 50;
export const slippagePercent = SLIPPAGE_BPS / 100;
export const minimumReceived = (amount: bigint) =>
  minAmountOut(amount, SLIPPAGE_BPS);

export function transactionMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return /reject|declin|cancel/i.test(message)
    ? "Cancelled in wallet."
    : message;
}
