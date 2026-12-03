import { minAmountOut } from "@permitswap/sdk";

export const CANCELLED_MESSAGE = "Cancelled in wallet.";
export const SLIPPAGE_BPS = 50;
export const slippagePercent = SLIPPAGE_BPS / 100;
export const minimumReceived = (amount: bigint) =>
  minAmountOut(amount, SLIPPAGE_BPS);

export function transactionMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/cancel|declin|user.*reject/i.test(message)) return CANCELLED_MESSAGE;
  if (/Contract error #\d+/i.test(message))
    return "The contract refused this transaction.";
  return message;
}

export function validPoolFee(value: string): boolean {
  const fee = Number(value);
  return (
    value.trim() !== "" && Number.isInteger(fee) && fee >= 0 && fee <= 1000
  );
}
