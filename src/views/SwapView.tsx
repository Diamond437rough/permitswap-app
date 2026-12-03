import { useEffect, useState } from "react";
import {
  FactoryClient,
  Invoker,
  PoolClient,
  diagnoseAddLiquidity,
  diagnoseRemoveLiquidity,
  diagnoseSwap,
  lpBalance,
  quoteAddLiquidity,
  quoteRemoveLiquidity,
  quoteSwap,
  setAuthorization,
  type Diagnosis,
  type RemoveLiquidityQuote,
  type SwapQuote,
} from "@permitswap/sdk";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { ArrowIcon, ShieldIcon } from "../components/Icons";
import { UNIT, short, units, exactUnits, parseUnits } from "../lib/amounts";
import {
  SLIPPAGE_BPS,
  minimumReceived,
  slippagePercent,
  transactionMessage,
} from "../lib/trading";
import { walletSigner } from "../lib/wallet";
import type { PoolView } from "../lib/pools";
import { DiagnosisCard, EmptyState } from "../components/States";

export function SwapView({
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
  const [direction, setDirection] = useState(0);
  const [amount, setAmount] = useState("");
  const [quote, setQuote] = useState<SwapQuote | null>(null);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    hash: string;
    amountOut: bigint;
    quoted: bigint;
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setQuote(null);
    setDiagnosis(null);
    setResult(null);
    setError("");
  }, [selectedPool, direction]);

  useEffect(() => {
    if (!pool) return;
    let active = true;
    setQuote(null);
    setDiagnosis(null);
    const run = async () => {
      setError("");
      try {
        const parsed = amount ? parseUnits(amount) : 0n;
        if (parsed > 0n) {
          const tokenIn = pool.assets[direction]!.id;
          const next = await quoteSwap(chain.reader, pool.id, tokenIn, parsed);
          if (active) setQuote(next);
          if (wallet) {
            const check = await diagnoseSwap(chain.reader, pool.id, {
              sender: wallet,
              recipient: wallet,
              tokenIn,
            });
            if (active) setDiagnosis(check);
          }
        } else if (wallet) {
          const tokenIn = pool.assets[direction]!.id;
          const check = await diagnoseSwap(chain.reader, pool.id, {
            sender: wallet,
            recipient: wallet,
            tokenIn,
          });
          if (active) setDiagnosis(check);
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
  }, [amount, pool, direction, wallet, chain.reader]);

  if (!pool)
    return (
      <EmptyState
        title="Your market starts here"
        text="Connect a factory in your configuration to discover permissioned pools, or create one when your deployment is ready."
      />
    );

  const inAsset = pool.assets[direction]!;
  const outAsset = pool.assets[direction === 0 ? 1 : 0]!;

  const execute = async () => {
    if (!wallet) return connect();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      if (!quote) throw new Error("Wait for a current quote.");
      const amountIn = parseUnits(amount);
      const check = await diagnoseSwap(chain.reader, pool.id, {
        sender: wallet,
        recipient: wallet,
        tokenIn: inAsset.id,
      });
      setDiagnosis(check);
      if (!check.ok)
        throw new Error(
          "Authorization changed. Review the pre-flight details before signing.",
        );
      const signer = walletSigner(wallet, chain.config.network.passphrase);
      const invoker = Invoker.forNetwork(chain.config.network, signer, {
        pool: pool.id,
        hook: pool.config.hook,
        lpToken: pool.config.lpToken,
      });
      const res = await new PoolClient(pool.id, chain.reader, invoker).swap({
        tokenIn: inAsset.id,
        amountIn,
        recipient: wallet,
        minOut: minimumReceived(quote.amountOut),
        slippageBps: SLIPPAGE_BPS,
      });
      setResult({ ...res, quoted: quote.amountOut });
      refresh();
    } catch (e) {
      setError(transactionMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="trade-layout">
      <div className="trade-column">
        <div className="panel swap-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">CONTRACT</p>
              <h2>Swap assets</h2>
            </div>
            <select
              aria-label="Pool"
              value={pool.id}
              onChange={(e) => setSelectedPool(e.target.value)}
            >
              {pools.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.assets[0].symbol} / {item.assets[1].symbol}
                </option>
              ))}
            </select>
          </div>

          <label className="amount-box">
            <span className="amount-label">You pay</span>
            <div className="amount-row">
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                aria-label="Amount to pay"
              />
              <span className="asset-chip">
                <span className="asset-dot">{inAsset.symbol.slice(0, 1)}</span>
                {inAsset.symbol}
              </span>
            </div>
          </label>

          <button
            className="swap-direction"
            onClick={() => setDirection((direction + 1) % 2)}
            aria-label="Reverse swap direction"
          >
            <ArrowIcon />
          </button>

          <div className="amount-box">
            <span className="amount-label">You receive</span>
            <div className="amount-row">
              <strong>
                {quote ? units(quote.amountOut, outAsset.decimals) : "0.00"}
              </strong>
              <span className="asset-chip">
                <span className="asset-dot">{outAsset.symbol.slice(0, 1)}</span>
                {outAsset.symbol}
              </span>
            </div>
          </div>

          {quote && (
            <div className="quote-grid">
              <span>
                Rate
                <strong>
                  1 {inAsset.symbol} ={" "}
                  {units(
                    (quote.amountOut * UNIT) / (quote.amountIn || 1n),
                    outAsset.decimals,
                    6,
                  )}{" "}
                  {outAsset.symbol}
                </strong>
              </span>
              <span>
                Fee<strong>{quote.feeBps / 100}%</strong>
              </span>
              <span>
                Price impact<strong>{units(quote.priceImpactBps, 2)}%</strong>
              </span>
              <span>
                Minimum received
                <strong>
                  {units(minimumReceived(quote.amountOut), outAsset.decimals)}
                </strong>
              </span>
            </div>
          )}

          {quote && (
            <p className="quote-note">
              Estimate based on the pool fee. The hook may change the fee; your
              {slippagePercent}% slippage minimum protects the trade.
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
              <strong>
                Received {units(result.amountOut, outAsset.decimals, 7)}{" "}
                {outAsset.symbol} (quoted{" "}
                {units(result.quoted, outAsset.decimals, 7)})
              </strong>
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
              (Boolean(wallet) && (!diagnosis?.ok || !quote)) ||
              !amount
            }
            onClick={execute}
          >
            {busy
              ? "Confirm in wallet"
              : !wallet
                ? "Connect wallet to swap"
                : diagnosis && !diagnosis.ok
                  ? "Trade not available"
                  : "Review swap"}
          </button>
        </div>
      </div>

      <aside className="preflight-column">
        <div className="pool-summary">
          <p className="eyebrow">POOL STATUS</p>
          <div
            className={
              pool.cleared === true
                ? "status-card clear"
                : "status-card waiting"
            }
          >
            <span className="status-icon">
              <ShieldIcon />
            </span>
            <div>
              <strong>
                {pool.cleared === true
                  ? "Issuer cleared"
                  : pool.cleared === false
                    ? "Waiting for issuer"
                    : "Status unavailable"}
              </strong>
              <p>
                {pool.cleared === true
                  ? "Both assets may be held by this pool."
                  : pool.cleared === false
                    ? "The pool cannot hold the regulated asset yet."
                    : "Could not read issuer clearance. Refresh to try again."}
              </p>
            </div>
          </div>
          <div className="summary-row">
            <span>{inAsset.symbol} reserve</span>
            <strong>
              {units(
                pool.assets[0].id === inAsset.id
                  ? pool.reserveA
                  : pool.reserveB,
                inAsset.decimals,
              )}
            </strong>
          </div>
          <div className="summary-row">
            <span>{outAsset.symbol} reserve</span>
            <strong>
              {units(
                pool.assets[0].id === outAsset.id
                  ? pool.reserveA
                  : pool.reserveB,
                outAsset.decimals,
              )}
            </strong>
          </div>
          <div className="summary-row">
            <span>Pool fee</span>
            <strong>{pool.config.feeBps / 100}%</strong>
          </div>
          <a
            className="contract-link"
            href={explorerUrl(chain.config, "contract", pool.id)}
            target="_blank"
            rel="noreferrer"
          >
            View pool contract <ArrowIcon size={14} />
          </a>
        </div>

        <DiagnosisCard diagnosis={diagnosis} wallet={wallet} />
      </aside>
    </section>
  );
}
