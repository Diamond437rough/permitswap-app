import { useEffect, useState } from "react";
import {
  FactoryClient,
  Invoker,
  PoolClient,
  diagnoseAddLiquidity,
  diagnoseRemoveLiquidity,
  diagnoseSwap,
  lpBalance,
  quoteAddLiquidity,
  quoteRemoveLiquidity,
  quoteSwap,
  setAuthorization,
  type Diagnosis,
  type RemoveLiquidityQuote,
  type SwapQuote,
} from "@permitswap/sdk";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { ArrowIcon, ShieldIcon } from "../components/Icons";
import { UNIT, short, units, exactUnits, parseUnits } from "../lib/amounts";
import { walletSigner } from "../lib/wallet";
import type { PoolView } from "../lib/pools";
import { DiagnosisCard, EmptyState } from "../components/States";

export function PoolsView({
  chain,
  pools,
  loading,
  error,
  onSelect,
  refresh,
}: {
  chain: Chain;
  pools: PoolView[];
  loading: boolean;
  error: string;
  onSelect: (id: string) => void;
  refresh: () => void;
}) {
  return (
    <section>
      <div className="section-toolbar">
        <div>
          <p className="eyebrow">DISCOVER</p>
          <h2>
            {pools.length} {pools.length === 1 ? "pool" : "pools"} found
          </h2>
        </div>
        <button className="secondary-button" onClick={refresh}>
          Refresh
        </button>
      </div>
      {loading && (
        <div className="loading-card">
          Reading the factory and pool contracts...
        </div>
      )}
      {error && (
        <div className="inline-alert error">Could not read pools: {error}</div>
      )}
      {!loading && !error && pools.length === 0 && (
        <EmptyState
          title="No pools in this factory"
          text="Create the first pool or configure VITE_FACTORY_ID for an existing deployment."
        />
      )}
      <div className="pool-grid">
        {pools.map((pool) => (
          <article className="pool-card" key={pool.id}>
            <div className="pool-card-top">
              <div className="asset-pair">
                <span className="asset-orb first">
                  {pool.assets[0].symbol.slice(0, 1)}
                </span>
                <span className="asset-orb second">
                  {pool.assets[1].symbol.slice(0, 1)}
                </span>
              </div>
              <span
                className={
                  pool.cleared === true
                    ? "mini-status clear"
                    : "mini-status waiting"
                }
              >
                {pool.cleared === true
                  ? "Cleared"
                  : pool.cleared === false
                    ? "Waiting"
                    : "Unknown"}
              </span>
            </div>
            <h3>
              {pool.assets[0].symbol} <span>/</span> {pool.assets[1].symbol}
            </h3>
            <p className="pool-name">
              {pool.assets[0].name} · {pool.assets[1].name}
            </p>
            <div className="reserve-grid">
              <div>
                <span>Reserve</span>
                <strong>
                  {units(pool.reserveA, pool.assets[0].decimals)}{" "}
                  {pool.assets[0].symbol}
                </strong>
              </div>
              <div>
                <span>Reserve</span>
                <strong>
                  {units(pool.reserveB, pool.assets[1].decimals)}{" "}
                  {pool.assets[1].symbol}
                </strong>
              </div>
            </div>
            <div className="pool-card-meta">
              <span>{pool.config.feeBps / 100}% fee</span>
              <a
                href={explorerUrl(chain.config, "contract", pool.config.hook)}
                target="_blank"
                rel="noreferrer"
              >
                Hook: {short(pool.config.hook)}
              </a>
            </div>
            <button className="card-action" onClick={() => onSelect(pool.id)}>
              Open pool <ArrowIcon />
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
