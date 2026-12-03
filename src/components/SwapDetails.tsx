import type { Diagnosis, Route } from "@permitswap/sdk";
import type { Chain } from "../chain";
import type { AssetMeta, PoolView } from "../lib/pools";
import { units } from "../lib/amounts";
import { explorerUrl } from "../config";
import { ArrowIcon, ShieldIcon } from "./Icons";
import { DiagnosisCard } from "./States";

export function SwapDetails({
  chain,
  pool,
  inAsset,
  outAsset,
  diagnosis,
  wallet,
  automatic,
  route,
  failed,
}: {
  chain: Chain;
  pool: PoolView;
  inAsset: AssetMeta;
  outAsset: AssetMeta;
  diagnosis: Diagnosis | null;
  wallet: string;
  automatic: boolean;
  route: Route | null;
  failed: boolean;
}) {
  return (
    <aside className="preflight-column">
      <div className="pool-summary">
        <p className="eyebrow">SELECTED POOL STATUS</p>
        <div
          className={
            pool.cleared === true ? "status-card clear" : "status-card waiting"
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
              pool.assets[0].id === inAsset.id ? pool.reserveA : pool.reserveB,
              inAsset.decimals,
            )}
          </strong>
        </div>
        <div className="summary-row">
          <span>{outAsset.symbol} reserve</span>
          <strong>
            {units(
              pool.assets[0].id === outAsset.id ? pool.reserveA : pool.reserveB,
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

      {automatic ? (
        <div className="preflight-card">
          <p className="eyebrow">ROUTE CHECK</p>
          <h3>
            {!wallet
              ? "Connect to check eligibility"
              : route
                ? "Eligible route found"
                : "No eligible route selected"}
          </h3>
          <p>
            The router checks issuer authorization for each hop. The chain makes
            the final decision.
          </p>
        </div>
      ) : (
        <DiagnosisCard diagnosis={diagnosis} wallet={wallet} failed={failed} />
      )}
    </aside>
  );
}
