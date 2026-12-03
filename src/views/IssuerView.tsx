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

export function IssuerView({
  chain,
  pools,
  wallet,
  networkOk,
  connect,
}: {
  chain: Chain;
  pools: PoolView[];
  wallet: string;
  networkOk: boolean;
  connect: () => void;
}) {
  const [asset, setAsset] = useState("");
  const [address, setAddress] = useState("");
  const [authorized, setAuthorized] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hash, setHash] = useState("");

  const execute = async () => {
    if (!wallet) return connect();
    setBusy(true);
    setError("");
    setHash("");
    try {
      const signer = walletSigner(wallet, chain.config.network.passphrase);
      const invoker = Invoker.forNetwork(chain.config.network, signer);
      const result = await setAuthorization(
        invoker,
        asset,
        address,
        authorized,
      );
      setHash(result.hash);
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
            <p className="eyebrow">AUTHORIZED ISSUER</p>
            <h2>Update authorization</h2>
          </div>
        </div>
        <label className="field">
          <span>Asset contract</span>
          <input
            value={asset}
            onChange={(e) => setAsset(e.target.value)}
            placeholder="C..."
          />
        </label>
        <label className="field">
          <span>Wallet or pool address</span>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="G... or C..."
          />
        </label>
        <div className="segment-control issuer-mode">
          <button
            className={authorized ? "active" : ""}
            onClick={() => setAuthorized(true)}
          >
            Authorize
          </button>
          <button
            className={!authorized ? "active" : ""}
            onClick={() => setAuthorized(false)}
          >
            Revoke
          </button>
        </div>
        {error && <div className="inline-alert error">{error}</div>}
        {hash && (
          <div className="success-card">
            <strong>Authorization submitted</strong>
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
            busy || (Boolean(wallet) && !networkOk) || !asset || !address
          }
          onClick={execute}
        >
          {busy
            ? "Confirm in wallet"
            : wallet
              ? authorized
                ? "Authorize address"
                : "Revoke address"
              : "Connect issuer wallet"}
        </button>
      </div>
      <aside className="preflight-column">
        <div className="pool-summary">
          <p className="eyebrow">DISCOVERED POOLS</p>
          {pools.map((pool) => (
            <button
              className="pool-address-row"
              key={pool.id}
              onClick={() => setAddress(pool.id)}
            >
              <span>
                {pool.assets[0].symbol}/{pool.assets[1].symbol}
              </span>
              <strong>{short(pool.id)}</strong>
            </button>
          ))}
          {pools.length === 0 && <p>No pools loaded from the factory.</p>}
        </div>
      </aside>
    </section>
  );
}
