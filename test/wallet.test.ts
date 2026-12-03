import { describe, expect, it, vi } from "vitest";
import { getNetworkDetails } from "@stellar/freighter-api";
import { matchesNetwork, walletOnNetwork } from "../src/lib/wallet";

vi.mock("@stellar/freighter-api", () => ({
  getNetworkDetails: vi.fn(),
  getAddress: vi.fn(),
  requestAccess: vi.fn(),
  signTransaction: vi.fn(),
}));

describe("wallet network", () => {
  it("requires the configured network passphrase", () => {
    expect(matchesNetwork("testnet", "testnet")).toBe(true);
    expect(matchesNetwork("mainnet", "testnet")).toBe(false);
    expect(matchesNetwork("", "testnet")).toBe(false);
  });
  it("checks Freighter's returned passphrase and propagates errors", async () => {
    const getDetails = vi.mocked(getNetworkDetails);
    getDetails.mockResolvedValueOnce({
      network: "PUBLIC",
      networkUrl: "",
      networkPassphrase: "mainnet",
    });
    expect(await walletOnNetwork("testnet")).toBe(false);
    getDetails.mockResolvedValueOnce({
      network: "TESTNET",
      networkUrl: "",
      networkPassphrase: "testnet",
    });
    expect(await walletOnNetwork("testnet")).toBe(true);
    getDetails.mockResolvedValueOnce({
      network: "",
      networkUrl: "",
      networkPassphrase: "",
      error: { code: 1, message: "Wallet unavailable" },
    });
    await expect(walletOnNetwork("testnet")).rejects.toThrow(
      "Wallet unavailable",
    );
  });
});
