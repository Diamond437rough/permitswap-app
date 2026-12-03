import { short } from "../lib/amounts";
import type { AssetMeta } from "../lib/pools";

export function RouteAssets({
  assets,
  input,
  output,
  onInput,
  onOutput,
}: {
  assets: AssetMeta[];
  input: string;
  output: string;
  onInput: (id: string) => void;
  onOutput: (id: string) => void;
}) {
  return (
    <div className="route-assets">
      <label className="field">
        <span>Pay with</span>
        <select value={input} onChange={(e) => onInput(e.target.value)}>
          {assets.map((asset) => (
            <option key={asset.id} value={asset.id}>
              {asset.symbol} · {asset.name} · {short(asset.id)}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Receive</span>
        <select value={output} onChange={(e) => onOutput(e.target.value)}>
          {assets.map((asset) => (
            <option key={asset.id} value={asset.id}>
              {asset.symbol} · {asset.name} · {short(asset.id)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
