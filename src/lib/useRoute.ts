import { useEffect, useState } from "react";
import { Router, type Route } from "@permitswap/sdk";
import type { Chain } from "../chain";
import type { PoolView } from "./pools";
import { parseUnits } from "./amounts";

export function useRoute(
  chain: Chain,
  pools: PoolView[],
  tokenIn: string,
  tokenOut: string,
  amount: string,
  wallet: string,
  enabled: boolean,
) {
  const [route, setRoute] = useState<Route | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setRoute(null);
    setError("");
    if (!enabled || !tokenIn || !tokenOut || !amount) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const value = parseUnits(amount);
        if (value <= 0n) throw new Error("Enter an amount greater than zero.");
        const router = new Router(
          chain.reader,
          pools.map((pool) => pool.id),
        );
        const next = await router.quote(
          tokenIn,
          tokenOut,
          value,
          wallet ? { sender: wallet, recipient: wallet } : {},
        );
        if (active) {
          setRoute(next ?? null);
          if (!next)
            setError(
              "No eligible route is available for these assets and this wallet.",
            );
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setLoading(false);
      }
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [amount, chain.reader, pools, tokenIn, tokenOut, wallet, enabled]);
  return { route, error, loading };
}
