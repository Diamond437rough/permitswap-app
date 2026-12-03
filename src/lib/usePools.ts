import { useEffect, useState } from "react";
import type { Reader } from "@permitswap/sdk";
import { loadPools, type PoolView } from "./pools";

export function usePools(
  reader: Reader,
  factory: string | undefined,
  refresh: number,
) {
  const [pools, setPools] = useState<PoolView[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!factory) return;
    let active = true;
    setLoading(true);
    setError("");
    loadPools(reader, factory)
      .then((loaded) => {
        if (active) setPools(loaded);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [factory, reader, refresh]);
  return { pools, loading, error };
}
