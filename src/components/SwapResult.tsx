import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { units } from "../lib/amounts";
import type { AssetMeta } from "../lib/pools";
import type { SwapOutcome } from "../lib/swap";
import { ArrowIcon } from "./Icons";

export function SwapResult({
  chain,
  result,
  outAsset,
}: {
  chain: Chain;
  result: SwapOutcome;
  outAsset: AssetMeta;
}) {
  return (
    <div className="success-card">
      <strong>
        Received {units(result.amountOut, outAsset.decimals, 7)}{" "}
        {outAsset.symbol} (quoted {units(result.quoted, outAsset.decimals, 7)})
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
  );
}
