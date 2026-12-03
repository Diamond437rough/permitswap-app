import { describe, expect, it } from "vitest";
import { StrKey } from "@stellar/stellar-sdk";
import { loadPools } from "../src/lib/pools";

const pool = StrKey.encodeContract(new Uint8Array(32));

describe("pool loading", () => {
  it("reads metadata, reserves and clearance from the contracts", async () => {
    const reader = {
      call: async (id: string, method: string): Promise<unknown> => {
        if (method === "pools") return [pool];
        if (method === "config")
          return {
            token_a: "a",
            token_b: "b",
            hook: "hook",
            lp_token: "lp",
            fee_bps: 30,
          };
        if (method === "reserves") return [12n, 34n];
        if (method === "pool_cleared") return true;
        if (method === "symbol") return id.toUpperCase();
        if (method === "name") return `Asset ${id}`;
        if (method === "decimals") return 7;
        throw new Error("unexpected call");
      },
    };
    const pools = await loadPools(reader, "factory");
    expect(pools[0]).toMatchObject({
      reserveA: 12n,
      reserveB: 34n,
      cleared: true,
    });
    expect(pools[0]?.assets.map((asset) => asset.symbol)).toEqual(["A", "B"]);
  });
});
