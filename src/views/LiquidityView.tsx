import { useEffect, useState } from "react";
import {
  Invoker,
  PoolClient,
  diagnoseAddLiquidity,
  diagnoseRemoveLiquidity,
  lpBalance,
  quoteAddLiquidity,
  quoteRemoveLiquidity,
  type Diagnosis,
  type RemoveLiquidityQuote,
} from "@permitswap/sdk";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { ArrowIcon } from "../components/Icons";
import { ShareTransfer } from "../components/ShareTransfer";
import { Position } from "../components/Position";
import { DiagnosisCard, EmptyState } from "../components/States";
import { units, exactUnits, parseUnits } from "../lib/amounts";
import type { PoolView } from "../lib/pools";
import {
  SLIPPAGE_BPS,
  minimumReceived,
  transactionMessage,
} from "../lib/trading";
import { walletSigner } from "../lib/wallet";

export function LiquidityView({
  chain,
  pools,
  selectedPool,
  setSelectedPool,
  wallet,
  networkOk,
  connect,
  refresh,
}: {
  chain: Chain;
  pools: PoolView[];
  selectedPool: string;
  setSelectedPool: (id: string) => void;
  wallet: string;
  networkOk: boolean;
  connect: () => void;
  refresh: () => void;
}) {
  const pool = pools.find((item) => item.id === selectedPool) ?? pools[0];
  const [mode, setMode] = useState<"add" | "remove">("add");
  const [amountA, setAmountA] = useState("");
  const [amountB, setAmountB] = useState("");
  const [shares, setShares] = useState("");
  const [quote, setQuote] = useState<unknown>(null);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [balance, setBalance] = useState<bigint>(0n);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    hash: string;
    details: string;
  } | null>(null);
  const [positionVersion, setPositionVersion] = useState(0);

  useEffect(() => {
    if (!pool) return;
    let active = true;
    setQuote(null);
    setDiagnosis(null);
    const run = async () => {
      setError("");
      try {
        if (wallet) {
          const check =
            mode === "add"
              ? await diagnoseAddLiquidity(chain.reader, pool.id, {
                  provider: wallet,
                  lpRecipient: wallet,
                })
              : await diagnoseRemoveLiquidity(chain.reader, pool.id, {
                  owner: wallet,
                  recipient: wallet,
                });
          if (active) setDiagnosis(check);
          const nextBalance = await lpBalance(
            chain.reader,
            pool.config.lpToken,
            wallet,
          );
          if (active) setBalance(nextBalance);
        }
        if (mode === "add") {
          const a = amountA ? parseUnits(amountA) : 0n;
          const b = amountB ? parseUnits(amountB) : 0n;
          if (a > 0n && b > 0n) {
            const next = await quoteAddLiquidity(chain.reader, pool.id, a, b);
            if (active) setQuote(next);
          }
        } else {
          const value = shares ? parseUnits(shares) : 0n;
          if (value > 0n) {
            const next = await quoteRemoveLiquidity(
              chain.reader,
              pool.id,
              value,
            );
            if (active) setQuote(next);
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
  }, [pool, mode, amountA, amountB, shares, wallet, chain.reader]);

  if (!pool)
    return (
      <EmptyState
        title="No pool selected"
        text="Create or discover a pool before managing liquidity."
      />
    );

  const execute = async () => {
    if (!wallet) return connect();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const check =
        mode === "add"
          ? await diagnoseAddLiquidity(chain.reader, pool.id, {
              provider: wallet,
              lpRecipient: wallet,
            })
          : await diagnoseRemoveLiquidity(chain.reader, pool.id, {
              owner: wallet,
              recipient: wallet,
            });
      setDiagnosis(check);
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
      const res =
        mode === "add"
          ? await client.addLiquidity({
              amountA: parseUnits(amountA),
              amountB: parseUnits(amountB),
              lpRecipient: wallet,
              slippageBps: SLIPPAGE_BPS,
            })
          : await client.removeLiquidity({
              shares: parseUnits(shares),
              recipient: wallet,
              slippageBps: SLIPPAGE_BPS,
            });
      const details =
        "shares" in res
          ? `Received ${units(res.shares, 7, 7)} LP shares.`
          : `Received ${units(res.amountA, pool.assets[0].decimals, 7)} ${pool.assets[0].symbol} and ${units(res.amountB, pool.assets[1].decimals, 7)} ${pool.assets[1].symbol}.`;
      setResult({ hash: res.hash, details });
      setPositionVersion((n) => n + 1);
      refresh();
    } catch (e) {
      setError(transactionMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const addQuote = quote as {
    amountA: bigint;
    amountB: bigint;
    shares: bigint;
  } | null;
  const removeQuote = quote as RemoveLiquidityQuote | null;

  return (
    <section className="trade-layout">
      <div className="trade-column">
        <div className="panel swap-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">POSITION</p>
              <h2>Liquidity</h2>
            </div>
            <select
              value={pool.id}
              onChange={(e) => setSelectedPool(e.target.value)}
            >
              {pools.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.assets[0].symbol} / {item.assets[1].symbol}
                </option>
              ))}
            </select>
          </div>
          <div className="segment-control">
            <button
              className={mode === "add" ? "active" : ""}
              onClick={() => setMode("add")}
            >
              Add
            </button>
            <button
              className={mode === "remove" ? "active" : ""}
              onClick={() => setMode("remove")}
            >
              Remove
            </button>
          </div>
          {mode === "add" ? (
            <>
              <label className="amount-box">
                <span className="amount-label">
                  {pool.assets[0].symbol} amount
                </span>
                <div className="amount-row">
                  <input
                    value={amountA}
                    onChange={(e) => setAmountA(e.target.value)}
                    placeholder="0.00"
                  />
                  <span className="asset-chip">{pool.assets[0].symbol}</span>
                </div>
              </label>
              <label className="amount-box">
                <span className="amount-label">
                  {pool.assets[1].symbol} amount
                </span>
                <div className="amount-row">
                  <input
                    value={amountB}
                    onChange={(e) => setAmountB(e.target.value)}
                    placeholder="0.00"
                  />
                  <span className="asset-chip">{pool.assets[1].symbol}</span>
                </div>
              </label>
            </>
          ) : (
            <label className="amount-box">
              <span className="amount-label">LP shares to remove</span>
              <div className="amount-row">
                <input
                  value={shares}
                  onChange={(e) => setShares(e.target.value)}
                  placeholder="0.00"
                />
                <button
                  className="max-button"
                  onClick={() => setShares(exactUnits(balance))}
                >
                  MAX
                </button>
              </div>
            </label>
          )}
          {mode === "add" && addQuote && (
            <div className="quote-grid">
              <span>
                LP shares<strong>{units(addQuote.shares)}</strong>
              </span>
              <span>
                {pool.assets[0].symbol}
                <strong>
                  {units(addQuote.amountA, pool.assets[0].decimals)}
                </strong>
              </span>
              <span>
                {pool.assets[1].symbol}
                <strong>
                  {units(addQuote.amountB, pool.assets[1].decimals)}
                </strong>
              </span>
            </div>
          )}
          {mode === "remove" && removeQuote && (
            <div className="quote-grid">
              <span>
                {pool.assets[0].symbol}
                <strong>
                  {units(removeQuote.amountA, pool.assets[0].decimals)}
                </strong>
              </span>
              <span>
                {pool.assets[1].symbol}
                <strong>
                  {units(removeQuote.amountB, pool.assets[1].decimals)}
                </strong>
              </span>
              <span>
                Minimum {pool.assets[0].symbol}
                <strong>
                  {units(
                    minimumReceived(removeQuote.amountA),
                    pool.assets[0].decimals,
                    7,
                  )}
                </strong>
              </span>
              <span>
                Minimum {pool.assets[1].symbol}
                <strong>
                  {units(
                    minimumReceived(removeQuote.amountB),
                    pool.assets[1].decimals,
                    7,
                  )}
                </strong>
              </span>
            </div>
          )}
          {mode === "remove" && removeQuote && (
            <p className="quote-note">
              Minimums use the {SLIPPAGE_BPS / 100}% slippage setting and are
              refreshed from a new quote before signing.
            </p>
          )}
          {error && (
            <div
              className={
                error === "Cancelled in wallet."
                  ? "inline-alert"
                  : "inline-alert error"
              }
            >
              {error}
            </div>
          )}
          {result && (
            <div className="success-card">
              <strong>{result.details}</strong>
              <a
                href={explorerUrl(chain.config, "tx", result.hash)}
                target="_blank"
                rel="noreferrer"
              >
                View transaction <ArrowIcon size={14} />
              </a>
            </div>
          )}
          <button
            className="primary-button"
            disabled={
              busy ||
              (Boolean(wallet) && !networkOk) ||
              (Boolean(wallet) && (!diagnosis?.ok || !quote))
            }
            onClick={execute}
          >
            {busy
              ? "Confirm in wallet"
              : !wallet
                ? "Connect wallet"
                : diagnosis && !diagnosis.ok
                  ? "Liquidity not available"
                  : mode === "add"
                    ? "Add liquidity"
                    : "Remove liquidity"}
          </button>
        </div>
        <ShareTransfer
          chain={chain}
          pool={pool.id}
          lpToken={pool.config.lpToken}
          wallet={wallet}
          networkOk={networkOk}
          refresh={() => {
            setPositionVersion((n) => n + 1);
            refresh();
          }}
        />
      </div>
      <aside className="preflight-column">
        <Position
          chain={chain}
          pool={pool}
          wallet={wallet}
          refresh={positionVersion}
        />
        <DiagnosisCard
          diagnosis={diagnosis}
          wallet={wallet}
          failed={Boolean(error)}
        />
      </aside>
    </section>
  );
}
