import { useState } from "react";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { ArrowIcon } from "../components/Icons";
import { useToast } from "../components/Toasts";
import { LiquidityFields } from "../components/LiquidityFields";
import { LiquidityQuotes } from "../components/LiquidityQuotes";
import { Position } from "../components/Position";
import { ShareTransfer } from "../components/ShareTransfer";
import { DiagnosisCard, EmptyState, ErrorNote } from "../components/States";
import {
  submitLiquidity,
  type LiquidityAmounts,
  type LiquidityMode,
} from "../lib/liquidity";
import type { PoolView } from "../lib/pools";
import { transactionMessage } from "../lib/trading";
import { useLiquidityQuote } from "../lib/useLiquidityQuote";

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
  const notify = useToast();
  const pool = pools.find((item) => item.id === selectedPool) ?? pools[0];
  const [mode, setMode] = useState<LiquidityMode>("add");
  const [input, setInput] = useState<LiquidityAmounts>({
    a: "",
    b: "",
    shares: "",
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    hash: string;
    details: string;
  } | null>(null);
  const [positionVersion, setPositionVersion] = useState(0);
  const {
    addQuote,
    removeQuote,
    diagnosis,
    balance,
    error,
    setDiagnosis,
    setError,
  } = useLiquidityQuote(chain, pool, wallet, mode, input, positionVersion);

  if (!pool)
    return (
      <EmptyState
        title="No pool selected"
        text="Create or discover a pool before managing liquidity."
      />
    );

  const quote = mode === "add" ? addQuote : removeQuote;

  const execute = async () => {
    if (!wallet) return connect();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const outcome = await submitLiquidity(
        chain,
        pool,
        wallet,
        mode,
        input,
        setDiagnosis,
      );
      setResult(outcome);
      notify({
        tone: "success",
        title: mode === "add" ? "Liquidity added" : "Liquidity removed",
        detail: outcome.details,
        links: [
          {
            label: "View transaction",
            href: explorerUrl(chain.config, "tx", outcome.hash),
          },
        ],
      });
      setPositionVersion((n) => n + 1);
      refresh();
    } catch (e) {
      const message = transactionMessage(e);
      setError(message);
      notify({
        tone: "error",
        title: "Liquidity update failed",
        detail: message,
      });
    } finally {
      setBusy(false);
    }
  };

  const label = busy
    ? "Confirm in wallet"
    : !wallet
      ? "Connect wallet"
      : diagnosis && !diagnosis.ok
        ? "Liquidity not available"
        : mode === "add"
          ? "Add liquidity"
          : "Remove liquidity";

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
          <LiquidityFields
            pool={pool}
            mode={mode}
            input={input}
            balance={balance}
            onChange={(next) => setInput((prev) => ({ ...prev, ...next }))}
          />
          <LiquidityQuotes
            pool={pool}
            add={mode === "add" ? addQuote : null}
            remove={mode === "remove" ? removeQuote : null}
          />
          {error && <ErrorNote message={error} />}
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
            {label}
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
