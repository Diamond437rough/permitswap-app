import type { Route } from "@permitswap/sdk";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { short } from "../lib/amounts";

export function RoutePanel({
  chain,
  route,
  loading,
  error,
}: {
  chain: Chain;
  route: Route | null;
  loading: boolean;
  error: string;
}) {
  return (
    <>
      {route && (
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
      {route?.hops.length === 2 && (
        <div className="preflight-card blocked">
          <h3>Two transactions</h3>
          <p>
            This route is not atomic. If the second transaction fails, you will
            hold the middle asset.
          </p>
        </div>
      )}
      {loading && <p>Finding an eligible route...</p>}
      {error && <div className="inline-alert error">{error}</div>}
    </>
  );
}
