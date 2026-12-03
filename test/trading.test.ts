import { describe, expect, it } from "vitest";
import {
  CANCELLED_MESSAGE,
  minimumReceived,
  SLIPPAGE_BPS,
  slippagePercent,
  transactionMessage,
  validPoolFee,
} from "../src/lib/trading";

describe("trade protection", () => {
  it("uses one slippage setting for the floor and display", () => {
    expect(SLIPPAGE_BPS).toBe(50);
    expect(slippagePercent).toBe(0.5);
    expect(minimumReceived(10_000n)).toBe(9_950n);
  });
  it("accepts only fee basis points within the contract limit", () => {
    for (const value of ["0", "30", "1000"])
      expect(validPoolFee(value)).toBe(true);
    for (const value of ["", "-1", "1001", "3.5", "no"])
      expect(validPoolFee(value)).toBe(false);
  });
  it("describes wallet rejections neutrally", () => {
    expect(transactionMessage(new Error("User declined"))).toBe(
      CANCELLED_MESSAGE,
    );
    expect(transactionMessage(new Error("Contract error #5"))).toBe(
      "The contract refused this transaction.",
    );
    expect(transactionMessage(new Error("Network unavailable"))).toBe(
      "Network unavailable",
    );
  });
});
