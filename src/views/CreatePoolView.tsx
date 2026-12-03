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
import { walletSigner } from "../lib/wallet";
import type { PoolView } from "../lib/pools";
import { DiagnosisCard, EmptyState } from "../components/States";

export function CreatePoolView({
  chain,
  wallet,
  networkOk,
  connect,
  onCreated,
}: {
  chain: Chain;
  wallet: string;
  networkOk: boolean;
  connect: () => void;
  onCreated: (id: string) => void;
}) {
  const [tokenA, setTokenA] = useState("");
  const [tokenB, setTokenB] = useState("");
  const [fee, setFee] = useState("30");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hash, setHash] = useState("");

  const create = async () => {
    if (!wallet) return connect();
    if (!chain.config.factoryId || !chain.config.hookId) {
      setError("Set VITE_FACTORY_ID and VITE_HOOK_ID for this deployment.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const signer = walletSigner(wallet, chain.config.network.passphrase);
      const invoker = Invoker.forNetwork(chain.config.network, signer, {
        factory: chain.config.factoryId,
        hook: chain.config.hookId,
      });
      const factory = new FactoryClient(
        chain.config.factoryId,
        chain.reader,
        invoker,
      );
      const result = await factory.createPool({
        tokenA,
        tokenB,
        hook: chain.config.hookId,
        feeBps: Number(fee),
      });
      setHash(result.hash);
      onCreated(result.pool);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="form-layout">
      <div className="panel form-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">FACTORY</p>
            <h2>New pool parameters</h2>
          </div>
        </div>
        <label className="field">
          <span>Asset A contract</span>
          <input
            value={tokenA}
            onChange={(e) => setTokenA(e.target.value)}
            placeholder="C..."
          />
        </label>
        <label className="field">
          <span>Asset B contract</span>
          <input
            value={tokenB}
            onChange={(e) => setTokenB(e.target.value)}
            placeholder="C..."
          />
        </label>
        <label className="field">
          <span>Pool fee, basis points</span>
          <input
            type="number"
            min="0"
            max="1000"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
          />
        </label>
        {error && <div className="inline-alert error">{error}</div>}
        {hash && (
          <div className="success-card">
            <strong>Pool created</strong>
            <a
              href={explorerUrl(chain.config, "tx", hash)}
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
            busy || (Boolean(wallet) && !networkOk) || !tokenA || !tokenB
          }
          onClick={create}
        >
          {busy
            ? "Confirm in wallet"
            : wallet
              ? "Create pool"
              : "Connect wallet"}
        </button>
      </div>
      <aside className="preflight-column">
        <div className="preflight-card">
          <p className="eyebrow">HOOK</p>
          <h3>Authorized trading</h3>
          <p>
            {chain.config.hookId
              ? short(chain.config.hookId)
              : "Configure VITE_HOOK_ID"}
          </p>
          <p>
            A regulated pool must be authorized by the issuer before it can hold
            assets.
          </p>
        </div>
      </aside>
    </section>
  );
}
