import { useEffect, useState } from "react";
import {
  Invoker,
  PoolClient,
  Router,
  diagnoseSwap,
  quoteSwap,
  type Diagnosis,
  type SwapQuote,
} from "@permitswap/sdk";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { ArrowIcon } from "../components/Icons";
import { EmptyState } from "../components/States";
import { RouteAssets } from "../components/RouteAssets";
import { SwapDetails } from "../components/SwapDetails";
import { UNIT, short, units, parseUnits } from "../lib/amounts";
import type { PoolView } from "../lib/pools";
import {
  SLIPPAGE_BPS,
  minimumReceived,
  slippagePercent,
  transactionMessage,
} from "../lib/trading";
import { routeAssets } from "../lib/routing";
import { useRoute } from "../lib/useRoute";
import { walletSigner } from "../lib/wallet";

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
  const [automatic, setAutomatic] = useState(false);
  const [autoIn, setAutoIn] = useState("");
  const [autoOut, setAutoOut] = useState("");
  const [amount, setAmount] = useState("");
  const [quote, setQuote] = useState<SwapQuote | null>(null);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    hashes: string[];
    amountOut: bigint;
    quoted: bigint;
  } | null>(null);
  const [error, setError] = useState("");
  const assets = routeAssets(pools);
  const inId =
    automatic && autoIn ? autoIn : (pool?.assets[direction]?.id ?? "");
  const outId =
    automatic && autoOut
      ? autoOut
      : (pool?.assets[direction === 0 ? 1 : 0]?.id ?? "");
  const routeState = useRoute(
    chain,
    pools,
    inId,
    outId,
    amount,
    wallet,
    automatic,
  );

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
    if (automatic) {
      setError("");
      return;
    }
    const run = async () => {
      setError("");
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
  }, [amount, pool, direction, wallet, chain.reader, automatic]);

  if (!pool)
    return (
      <EmptyState
        title="Your market starts here"
        text={
          "Connect a factory in your configuration to discover permissioned " +
          "pools, or create one when your deployment is ready."
        }
      />
    );

  const inAsset =
    assets.find((asset) => asset.id === inId) ?? pool.assets[direction]!;
  const outAsset =
    assets.find((asset) => asset.id === outId) ??
    pool.assets[direction === 0 ? 1 : 0]!;
  const route = routeState.route;
  const displayQuote = automatic ? route : quote;

  const execute = async () => {
    if (!wallet) return connect();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      if (!displayQuote) throw new Error("Wait for a current quote.");
      const amountIn = parseUnits(amount);
      const signer = walletSigner(wallet, chain.config.network.passphrase);
      const invoker = Invoker.forNetwork(chain.config.network, signer, {
        pool: pool.id,
        hook: pool.config.hook,
        lpToken: pool.config.lpToken,
      });
      if (automatic && route) {
        for (const hop of route.hops) {
          const check = await diagnoseSwap(chain.reader, hop.pool, {
            sender: wallet,
            recipient: wallet,
            tokenIn: hop.tokenIn,
          });
          if (!check.ok)
            throw new Error(
              check.problems.map((problem) => problem.message).join(" "),
            );
        }
        const router = new Router(
          chain.reader,
          pools.map((item) => item.id),
        );
        const result = await router.swap(invoker, route, {
          slippageBps: SLIPPAGE_BPS,
          recipient: wallet,
        });
        setResult({
          hashes: result.hashes,
          amountOut: result.amountOut,
          quoted: route.amountOut,
        });
      } else {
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
        const result = await new PoolClient(
          pool.id,
          chain.reader,
          invoker,
        ).swap({
          tokenIn: inAsset.id,
          amountIn,
          recipient: wallet,
          minOut: minimumReceived(displayQuote.amountOut),
        });
        setResult({
          hashes: [result.hash],
          amountOut: result.amountOut,
          quoted: displayQuote.amountOut,
        });
      }
      refresh();
    } catch (e) {
      const message = transactionMessage(e);
      setError(
        automatic && route?.hops.length === 2
          ? `${message} If the first transaction completed, check your wallet for the middle asset.`
          : message,
      );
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

          <div className="segment-control" aria-label="Routing preference">
            <button
              className={!automatic ? "active" : ""}
              onClick={() => {
                setAutomatic(false);
                setResult(null);
              }}
            >
              Selected pool
            </button>
            <button
              className={automatic ? "active" : ""}
              onClick={() => {
                setAutomatic(true);
                setResult(null);
              }}
            >
              Best route
            </button>
          </div>
          {automatic && (
            <RouteAssets
              assets={assets}
              input={inId}
              output={outId}
              onInput={(id) => {
                setAutoIn(id);
                setResult(null);
              }}
              onOutput={(id) => {
                setAutoOut(id);
                setResult(null);
              }}
            />
          )}
          {automatic && route && (
            <div className="quote-note">
              Route:{" "}
              {route.hops.map((hop, index) => (
                <span key={hop.pool}>
                  {index > 0 ? " → " : ""}
                  <a
                    href={explorerUrl(chain.config, "contract", hop.pool)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {short(hop.pool)}
                  </a>
                </span>
              ))}
            </div>
          )}
          {automatic && route?.hops.length === 2 && (
            <div className="preflight-card blocked">
              <h3>Two transactions</h3>
              <p>
                This route is not atomic. If the second transaction fails, you
                will hold the middle asset.
              </p>
            </div>
          )}
          {automatic && routeState.loading && (
            <p>Finding an eligible route...</p>
          )}
          {automatic && routeState.error && (
            <div className="inline-alert error">{routeState.error}</div>
          )}
          <label className="amount-box">
            <span className="amount-label">You pay</span>
            <div className="amount-row">
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setResult(null);
                }}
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
            onClick={() => {
              if (automatic) {
                setAutoIn(outId);
                setAutoOut(inId);
                setResult(null);
              } else setDirection((direction + 1) % 2);
            }}
            aria-label="Reverse swap direction"
          >
            <ArrowIcon />
          </button>

          <div className="amount-box">
            <span className="amount-label">You receive</span>
            <div className="amount-row">
              <strong>
                {displayQuote
                  ? units(displayQuote.amountOut, outAsset.decimals)
                  : "0.00"}
              </strong>
              <span className="asset-chip">
                <span className="asset-dot">{outAsset.symbol.slice(0, 1)}</span>
                {outAsset.symbol}
              </span>
            </div>
          </div>

          {displayQuote && (
            <div className="quote-grid">
              <span>
                Rate
                <strong>
                  1 {inAsset.symbol} ={" "}
                  {units(
                    (displayQuote.amountOut * UNIT) /
                      (displayQuote.amountIn || 1n),
                    outAsset.decimals,
                    6,
                  )}{" "}
                  {outAsset.symbol}
                </strong>
              </span>
              <span>
                Fee
                <strong>
                  {automatic && route
                    ? route.hops
                        .map((hop) => `${hop.feeBps / 100}%`)
                        .join(" + ")
                    : `${quote!.feeBps / 100}%`}
                </strong>
              </span>
              <span>
                Price impact
                <strong>{units(displayQuote.priceImpactBps, 2)}%</strong>
              </span>
              <span>
                Minimum received
                <strong>
                  {units(
                    minimumReceived(displayQuote.amountOut),
                    outAsset.decimals,
                  )}
                </strong>
              </span>
            </div>
          )}

          {displayQuote && (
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
              <span>
                {result.hashes.map((hash, index) => (
                  <a
                    key={hash}
                    href={explorerUrl(chain.config, "tx", hash)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Transaction {index + 1} <ArrowIcon size={14} />
                  </a>
                ))}
              </span>
            </div>
          )}

          <button
            className="primary-button"
            disabled={
              busy ||
              (Boolean(wallet) && !networkOk) ||
              (Boolean(wallet) &&
                (automatic ? !route : !diagnosis?.ok || !quote)) ||
              !amount
            }
            onClick={execute}
          >
            {busy
              ? "Confirm in wallet"
              : !wallet
                ? "Connect wallet to swap"
                : !automatic && diagnosis && !diagnosis.ok
                  ? "Trade not available"
                  : "Swap assets"}
          </button>
        </div>
      </div>

      <SwapDetails
        chain={chain}
        pool={pool}
        inAsset={automatic ? pool.assets[0] : inAsset}
        outAsset={automatic ? pool.assets[1] : outAsset}
        diagnosis={diagnosis}
        wallet={wallet}
        automatic={automatic}
        route={route}
        failed={Boolean(error)}
      />
    </section>
  );
}
