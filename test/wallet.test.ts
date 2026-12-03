import { describe, expect, it } from "vitest";
import { matchesNetwork } from "../src/lib/wallet";

describe("wallet network", () => {
  it("requires the configured network passphrase", () => {
    expect(matchesNetwork("testnet", "testnet")).toBe(true);
    expect(matchesNetwork("mainnet", "testnet")).toBe(false);
    expect(matchesNetwork("", "testnet")).toBe(false);
  });
});
