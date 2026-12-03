import type { SwapQuote } from "@permitswap/sdk";
import { UNIT, units } from "../lib/amounts";
import type { AssetMeta } from "../lib/pools";
import { minimumReceived, slippagePercent } from "../lib/trading";

type Priced = Pick<SwapQuote, "amountIn" | "amountOut" | "priceImpactBps">;

export function SwapQuoteGrid({
  quote,
  fee,
  inAsset,
  outAsset,
}: {
  quote: Priced;
  fee: string;
  inAsset: AssetMeta;
  outAsset: AssetMeta;
}) {
  const rate = (quote.amountOut * UNIT) / (quote.amountIn || 1n);
  return (
    <>
      <div className="quote-grid">
        <span>
          Rate
          <strong>
            1 {inAsset.symbol} = {units(rate, outAsset.decimals, 6)}{" "}
            {outAsset.symbol}
          </strong>
        </span>
        <span>
          Fee
          <strong>{fee}</strong>
        </span>
        <span>
          Price impact
          <strong>{units(quote.priceImpactBps, 2)}%</strong>
        </span>
        <span>
          Minimum received
          <strong>
            {units(minimumReceived(quote.amountOut), outAsset.decimals)}
          </strong>
        </span>
      </div>
      <p className="quote-note">
        Estimate based on the pool fee. The hook may change the fee; your{" "}
        {slippagePercent}% slippage minimum protects the trade.
      </p>
    </>
  );
}
