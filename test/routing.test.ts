import { describe, expect, it } from "vitest";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { findRoute } from "../src/lib/routing";

const id = (value: number) =>
  StrKey.encodeContract(new Uint8Array(32).fill(value));
const pools = [id(1), id(2)];
const wallet = Keypair.random().publicKey();

function reader(allowOutput: boolean) {
  return {
    call: async (contract: string, method: string): Promise<unknown> => {
      if (method === "config")
        return {
          token_a: contract === pools[0] ? "input" : "middle",
          token_b: contract === pools[0] ? "middle" : "output",
          lp_token: "lp",
          hook: "hook",
          fee_bps: 30,
        };
      if (method === "reserves") return [1_000_000n, 1_000_000n];
      if (method === "pool_cleared") return true;
      if (method === "authorized") return contract !== "output" || allowOutput;
      throw new Error("Unexpected call");
    },
  };
}

describe("eligible routing", () => {
  it("finds a two-hop route and excludes it if the recipient is not authorized", async () => {
    const route = await findRoute(
      reader(true),
      pools,
      "input",
      "output",
      10_000n,
      wallet,
    );
    expect(route?.hops).toHaveLength(2);
    expect(route?.amountOut).toBeGreaterThan(0n);
    expect(
      await findRoute(reader(false), pools, "input", "output", 10_000n, wallet),
    ).toBeUndefined();
  });
});
