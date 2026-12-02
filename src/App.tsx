import type { Chain } from "./chain";
import { ChainStatus } from "./components/ChainStatus";

export function App({ chain }: { chain: Chain | Error }) {
  return (
    <main>
      <h1>Permitswap</h1>
      <p>Compliant liquidity for regulated assets on Stellar.</p>
      {chain instanceof Error ? <p role="alert">{chain.message}</p> : <ChainStatus chain={chain} />}
    </main>
  );
}
