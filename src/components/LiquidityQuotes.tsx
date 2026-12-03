import type { AddLiquidityQuote, RemoveLiquidityQuote } from "@permitswap/sdk";
import { units } from "../lib/amounts";
import type { PoolView } from "../lib/pools";
import { SLIPPAGE_BPS, minimumReceived } from "../lib/trading";

export function LiquidityQuotes({
  pool,
  add,
  remove,
}: {
  pool: PoolView;
  add: AddLiquidityQuote | null;
  remove: RemoveLiquidityQuote | null;
}) {
  const [a, b] = pool.assets;
  if (add)
    return (
      <div className="quote-grid">
        <span>
          LP shares<strong>{units(add.shares)}</strong>
        </span>
        <span>
          {a.symbol}
          <strong>{units(add.amountA, a.decimals)}</strong>
        </span>
        <span>
          {b.symbol}
          <strong>{units(add.amountB, b.decimals)}</strong>
        </span>
      </div>
    );
  if (!remove) return null;
  return (
    <>
      <div className="quote-grid">
        <span>
          {a.symbol}
          <strong>{units(remove.amountA, a.decimals)}</strong>
        </span>
        <span>
          {b.symbol}
          <strong>{units(remove.amountB, b.decimals)}</strong>
        </span>
        <span>
          Minimum {a.symbol}
          <strong>
            {units(minimumReceived(remove.amountA), a.decimals, 7)}
          </strong>
        </span>
        <span>
          Minimum {b.symbol}
          <strong>
            {units(minimumReceived(remove.amountB), b.decimals, 7)}
          </strong>
        </span>
      </div>
      <p className="quote-note">
        Minimums use the {SLIPPAGE_BPS / 100}% slippage setting and are
        refreshed from a new quote before signing.
      </p>
    </>
  );
}
