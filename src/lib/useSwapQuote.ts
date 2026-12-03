import { useEffect, useState } from "react";
import {
  diagnoseSwap,
  quoteSwap,
  type Diagnosis,
  type SwapQuote,
} from "@permitswap/sdk";
import type { Chain } from "../chain";
import { parseUnits } from "./amounts";
import type { PoolView } from "./pools";

// quote and pre-flight for the selected pool, refreshed as the amount changes
export function useSwapQuote(
  chain: Chain,
  pool: PoolView | undefined,
  direction: number,
  amount: string,
  wallet: string,
  paused: boolean,
) {
  const [quote, setQuote] = useState<SwapQuote | null>(null);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!pool) return;
    let active = true;
    setQuote(null);
    setDiagnosis(null);
    setError("");
    if (paused) return;
    const run = async () => {
      try {
        const tokenIn = pool.assets[direction]!.id;
        if (wallet) {
          const check = await diagnoseSwap(chain.reader, pool.id, {
            sender: wallet,
            recipient: wallet,
            tokenIn,
          });
          if (active) setDiagnosis(check);
        }
        const parsed = amount ? parseUnits(amount) : 0n;
        if (parsed > 0n) {
          const next = await quoteSwap(chain.reader, pool.id, tokenIn, parsed);
          if (active) setQuote(next);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      }
    };
    const timer = window.setTimeout(run, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [amount, pool, direction, wallet, chain.reader, paused]);

  return { quote, diagnosis, error, setDiagnosis, setError };
}
