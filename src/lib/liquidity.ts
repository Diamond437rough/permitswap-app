import {
  Invoker,
  PoolClient,
  diagnoseAddLiquidity,
  diagnoseRemoveLiquidity,
  type Calls,
  type Diagnosis,
} from "@permitswap/sdk";
import type { Chain } from "../chain";
import { parseUnits, units } from "./amounts";
import type { PoolView } from "./pools";
import { SLIPPAGE_BPS } from "./trading";
import { walletSigner } from "./wallet";

export type LiquidityMode = "add" | "remove";

export function diagnoseLiquidity(
  reader: Calls,
  pool: string,
  wallet: string,
  mode: LiquidityMode,
): Promise<Diagnosis> {
  return mode === "add"
    ? diagnoseAddLiquidity(reader, pool, {
        provider: wallet,
        lpRecipient: wallet,
      })
    : diagnoseRemoveLiquidity(reader, pool, {
        owner: wallet,
        recipient: wallet,
      });
}

export interface LiquidityAmounts {
  a: string;
  b: string;
  shares: string;
}

export async function submitLiquidity(
  chain: Chain,
  pool: PoolView,
  wallet: string,
  mode: LiquidityMode,
  input: LiquidityAmounts,
  onDiagnosis: (check: Diagnosis) => void,
): Promise<{ hash: string; details: string }> {
  const check = await diagnoseLiquidity(chain.reader, pool.id, wallet, mode);
  onDiagnosis(check);
  if (!check.ok)
    throw new Error(
      "Authorization changed. Review the pre-flight details before signing.",
    );
  const invoker = Invoker.forNetwork(
    chain.config.network,
    walletSigner(wallet, chain.config.network.passphrase),
    { pool: pool.id, hook: pool.config.hook, lpToken: pool.config.lpToken },
  );
  const client = new PoolClient(pool.id, chain.reader, invoker);
  if (mode === "add") {
    const res = await client.addLiquidity({
      amountA: parseUnits(input.a),
      amountB: parseUnits(input.b),
      lpRecipient: wallet,
      slippageBps: SLIPPAGE_BPS,
    });
    return {
      hash: res.hash,
      details: `Received ${units(res.shares, 7, 7)} LP shares.`,
    };
  }
  const res = await client.removeLiquidity({
    shares: parseUnits(input.shares),
    recipient: wallet,
    slippageBps: SLIPPAGE_BPS,
  });
  const [a, b] = pool.assets;
  return {
    hash: res.hash,
    details:
      `Received ${units(res.amountA, a.decimals, 7)} ${a.symbol} and ` +
      `${units(res.amountB, b.decimals, 7)} ${b.symbol}.`,
  };
}
