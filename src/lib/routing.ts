import { Router, type Calls } from "@permitswap/sdk";
import type { PoolView } from "./pools";

export function routeAssets(pools: PoolView[]) {
  return [
    ...new Map(
      pools.flatMap((pool) => pool.assets).map((asset) => [asset.id, asset]),
    ).values(),
  ];
}

export function findRoute(
  reader: Calls,
  poolIds: string[],
  tokenIn: string,
  tokenOut: string,
  amount: bigint,
  wallet: string,
) {
  return new Router(reader, poolIds).quote(
    tokenIn,
    tokenOut,
    amount,
    wallet ? { sender: wallet, recipient: wallet } : {},
  );
}
