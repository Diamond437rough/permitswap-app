import { useEffect, useState } from "react";
import {
  lpBalance,
  lpSupply,
  quoteRemoveLiquidity,
  type RemoveLiquidityQuote,
} from "@permitswap/sdk";
import type { Chain } from "../chain";
import type { PoolView } from "../lib/pools";
import { units } from "../lib/amounts";

export function Position({
  chain,
  pool,
  wallet,
  refresh,
}: {
  chain: Chain;
  pool: PoolView;
  wallet: string;
  refresh: number;
}) {
  const [position, setPosition] = useState<{
    balance: bigint;
    supply: bigint;
    quote: RemoveLiquidityQuote | null;
  }>();
  const [error, setError] = useState("");
  useEffect(() => {
    setPosition(undefined);
    setError("");
    if (!wallet) return;
    let active = true;
    (async () => {
      const [balance, supply] = await Promise.all([
        lpBalance(chain.reader, pool.config.lpToken, wallet),
        lpSupply(chain.reader, pool.config.lpToken),
      ]);
      const quote =
        balance > 0n
          ? await quoteRemoveLiquidity(chain.reader, pool.id, balance)
          : null;
      if (active) setPosition({ balance, supply, quote });
    })().catch(() => {
      if (active) setError("Could not read this position. Try refreshing.");
    });
    return () => {
      active = false;
    };
  }, [chain.reader, pool, wallet, refresh]);
  return (
    <div className="pool-summary">
      <p className="eyebrow">YOUR POSITION</p>
      {!wallet ? (
        <p>Connect a wallet to see your position.</p>
      ) : error ? (
        <p>{error}</p>
      ) : !position ? (
        <p>Reading position...</p>
      ) : (
        <>
          <div className="position-value">
            <strong>{units(position.balance, 7, 7)}</strong>
            <span>LP shares</span>
          </div>
          <div className="summary-row">
            <span>Share of supply</span>
            <strong>
              {position.supply > 0n
                ? units((position.balance * 1_000_000n) / position.supply, 4, 4)
                : "0"}
              %
            </strong>
          </div>
          <div className="summary-row">
            <span>{pool.assets[0].symbol} redeemable</span>
            <strong>
              {position.quote
                ? units(position.quote.amountA, pool.assets[0].decimals, 7)
                : "0"}
            </strong>
          </div>
          <div className="summary-row">
            <span>{pool.assets[1].symbol} redeemable</span>
            <strong>
              {position.quote
                ? units(position.quote.amountB, pool.assets[1].decimals, 7)
                : "0"}
            </strong>
          </div>
          <p>
            Supply includes 1,000 shares locked forever on the first deposit.
            Redemption is an estimate.
          </p>
        </>
      )}
    </div>
  );
}
