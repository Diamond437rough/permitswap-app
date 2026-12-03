import {
  listPools,
  poolCleared,
  poolConfig,
  poolReserves,
  type Calls,
  type PoolConfig,
} from "@permitswap/sdk";

export interface AssetMeta {
  id: string;
  symbol: string;
  name: string;
  decimals: number;
}

export interface PoolView {
  id: string;
  config: PoolConfig;
  reserveA: bigint;
  reserveB: bigint;
  cleared: boolean | null;
  assets: [AssetMeta, AssetMeta];
}

export async function loadPools(
  reader: Calls,
  factory: string,
): Promise<PoolView[]> {
  const ids: string[] = [];
  for (let start = 0; ; start += 50) {
    const page = await listPools(reader, factory, start, 50);
    ids.push(...page);
    if (page.length < 50) break;
  }
  return Promise.all(
    ids.map(async (id): Promise<PoolView> => {
      const config = await poolConfig(reader, id);
      const [reserveA, reserveB] = await poolReserves(reader, id);
      const metadata = async (token: string): Promise<AssetMeta> => {
        const [symbol, name, decimals] = await Promise.all([
          reader.call(token, "symbol"),
          reader.call(token, "name"),
          reader.call(token, "decimals"),
        ]);
        return {
          id: token,
          symbol: String(symbol),
          name: String(name),
          decimals: Number(decimals),
        };
      };
      const [a, b, cleared] = await Promise.all([
        metadata(config.tokenA),
        metadata(config.tokenB),
        poolCleared(reader, config.hook, id).catch(() => null),
      ]);
      return { id, config, reserveA, reserveB, cleared, assets: [a, b] };
    }),
  );
}
