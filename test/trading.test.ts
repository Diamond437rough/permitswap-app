import { describe, expect, it } from "vitest";
import {
  minimumReceived,
  SLIPPAGE_BPS,
  slippagePercent,
  transactionMessage,
} from "../src/lib/trading";

describe("trade protection", () => {
  it("uses one slippage setting for the floor and display", () => {
    expect(SLIPPAGE_BPS).toBe(50);
    expect(slippagePercent).toBe(0.5);
    expect(minimumReceived(10_000n)).toBe(9_950n);
  });
  it("describes wallet rejections neutrally", () => {
    expect(transactionMessage(new Error("User declined"))).toBe(
      "Cancelled in wallet.",
    );
    expect(transactionMessage(new Error("Contract error #5"))).toBe(
      "The contract refused this transaction.",
    );
    expect(transactionMessage(new Error("Network unavailable"))).toBe(
      "Network unavailable",
    );
  });
});
