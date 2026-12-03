import { useEffect, useState } from "react";
import {
  lpBalance,
  quoteAddLiquidity,
  quoteRemoveLiquidity,
  type AddLiquidityQuote,
  type Diagnosis,
  type RemoveLiquidityQuote,
} from "@permitswap/sdk";
import type { Chain } from "../chain";
import { parseUnits } from "./amounts";
import {
  diagnoseLiquidity,
  type LiquidityAmounts,
  type LiquidityMode,
} from "./liquidity";
import type { PoolView } from "./pools";

// quote, pre-flight and the wallet's share balance for the selected pool
export function useLiquidityQuote(
  chain: Chain,
  pool: PoolView | undefined,
  wallet: string,
  mode: LiquidityMode,
  input: LiquidityAmounts,
  version: number,
) {
  const [addQuote, setAddQuote] = useState<AddLiquidityQuote | null>(null);
  const [removeQuote, setRemoveQuote] = useState<RemoveLiquidityQuote | null>(
    null,
  );
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [balance, setBalance] = useState(0n);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!pool) return;
    let active = true;
    setAddQuote(null);
    setRemoveQuote(null);
    setDiagnosis(null);
    if (!wallet) setBalance(0n);
    const run = async () => {
      setError("");
      try {
        if (wallet) {
          const check = await diagnoseLiquidity(
            chain.reader,
            pool.id,
            wallet,
            mode,
          );
          if (active) setDiagnosis(check);
          const next = await lpBalance(
            chain.reader,
            pool.config.lpToken,
            wallet,
          );
          if (active) setBalance(next);
        }
        if (mode === "add") {
          const a = input.a ? parseUnits(input.a) : 0n;
          const b = input.b ? parseUnits(input.b) : 0n;
          if (a > 0n && b > 0n) {
            const next = await quoteAddLiquidity(chain.reader, pool.id, a, b);
            if (active) setAddQuote(next);
          }
        } else {
          const shares = input.shares ? parseUnits(input.shares) : 0n;
          if (shares > 0n) {
            const next = await quoteRemoveLiquidity(
              chain.reader,
              pool.id,
              shares,
            );
            if (active) setRemoveQuote(next);
          }
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      }
    };
    const timer = window.setTimeout(run, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    pool,
    mode,
    input.a,
    input.b,
    input.shares,
    wallet,
    chain.reader,
    version,
  ]);

  return {
    addQuote,
    removeQuote,
    diagnosis,
    balance,
    error,
    setDiagnosis,
    setError,
  };
}
