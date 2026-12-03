import { listPools, poolCount } from "@permitswap/sdk";
import { useEffect, useState } from "react";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";

type Pools =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; count: number; first: string[] };

/** Reads the factory over the rpc. It is here to show the sdk works in the browser, replace it freely. */
export function ChainStatus({ chain }: { chain: Chain }) {
  const { config, reader } = chain;
  const [pools, setPools] = useState<Pools>({ state: "loading" });

  useEffect(() => {
    if (!config.factoryId) return;
    const factory = config.factoryId;
    let cancelled = false;
    (async () => {
      try {
        const [count, first] = await Promise.all([
          poolCount(reader, factory),
          listPools(reader, factory, 0, 5),
        ]);
        if (!cancelled) setPools({ state: "ready", count, first });
      } catch (e) {
        if (!cancelled)
          setPools({
            state: "error",
            message: e instanceof Error ? e.message : String(e),
          });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [config.factoryId, reader]);

  return (
    <dl>
      <dt>Network</dt>
      <dd data-testid="network">{config.network.name}</dd>
      <dt>RPC</dt>
      <dd>{config.network.rpcUrl}</dd>
      <dt>Factory</dt>
      <dd>
        {config.factoryId ? (
          <a
            href={explorerUrl(config, "contract", config.factoryId)}
            target="_blank"
            rel="noreferrer"
          >
            {config.factoryId}
          </a>
        ) : (
          "not configured, set VITE_FACTORY_ID"
        )}
      </dd>
      {config.factoryId && (
        <>
          <dt>Pools</dt>
          <dd data-testid="pools">
            {pools.state === "loading" && "loading"}
            {pools.state === "error" && `could not read: ${pools.message}`}
            {pools.state === "ready" &&
              `${pools.count} (${pools.first.length} listed)`}
          </dd>
        </>
      )}
    </dl>
  );
}
