import { exactUnits } from "../lib/amounts";
import type { LiquidityAmounts, LiquidityMode } from "../lib/liquidity";
import type { PoolView } from "../lib/pools";

export function LiquidityFields({
  pool,
  mode,
  input,
  balance,
  onChange,
}: {
  pool: PoolView;
  mode: LiquidityMode;
  input: LiquidityAmounts;
  balance: bigint;
  onChange: (next: Partial<LiquidityAmounts>) => void;
}) {
  if (mode === "remove")
    return (
      <label className="amount-box">
        <span className="amount-label">LP shares to remove</span>
        <div className="amount-row">
          <input
            value={input.shares}
            onChange={(e) => onChange({ shares: e.target.value })}
            placeholder="0.00"
          />
          <button
            className="max-button"
            onClick={() => onChange({ shares: exactUnits(balance) })}
          >
            MAX
          </button>
        </div>
      </label>
    );
  return (
    <>
      {([0, 1] as const).map((side) => (
        <label className="amount-box" key={side}>
          <span className="amount-label">
            {pool.assets[side].symbol} amount
          </span>
          <div className="amount-row">
            <input
              value={side === 0 ? input.a : input.b}
              onChange={(e) =>
                onChange(
                  side === 0 ? { a: e.target.value } : { b: e.target.value },
                )
              }
              placeholder="0.00"
            />
            <span className="asset-chip">{pool.assets[side].symbol}</span>
          </div>
        </label>
      ))}
    </>
  );
}
