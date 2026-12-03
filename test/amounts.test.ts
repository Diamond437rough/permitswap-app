import { describe, expect, it } from "vitest";
import { exactUnits, parseUnits, units } from "../src/lib/amounts";

describe("amount formatting", () => {
  it("round trips exact share balances without losing dust", () => {
    for (const amount of [0n, 1n, 123456789n, 987654321000001n]) {
      expect(parseUnits(exactUnits(amount))).toBe(amount);
    }
  });

  it("formats display values and rejects excess precision", () => {
    expect(units(123456789n)).toBe("12.3456");
    expect(parseUnits("12.3456789")).toBe(123456789n);
    expect(() => parseUnits("1.00000001")).toThrow();
  });
});
