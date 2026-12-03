import { useEffect, useState } from "react";
import {
  FactoryClient,
  Invoker,
  PoolClient,
  diagnoseAddLiquidity,
  diagnoseRemoveLiquidity,
  diagnoseSwap,
  lpBalance,
  listPools,
  poolCleared,
  poolConfig,
  poolReserves,
  quoteAddLiquidity,
  quoteRemoveLiquidity,
  quoteSwap,
  setAuthorization,
  xdrSigner,
  type Diagnosis,
  type PoolConfig,
  type RemoveLiquidityQuote,
  type SwapQuote,
} from "@permitswap/sdk";
import { getAddress, isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import type { Chain } from "./chain";
import { explorerUrl } from "./config";
import { ArrowIcon, CopyIcon, ShieldIcon, SwapIcon } from "./components/Icons";

interface AssetMeta {
  id: string;
  symbol: string;
  name: string;
  decimals: number;
}

interface PoolView {
  id: string;
  config: PoolConfig;
  reserveA: bigint;
  reserveB: bigint;
  cleared: boolean | null;
  assets: [AssetMeta, AssetMeta];
}

type Tab = "swap" | "pools" | "liquidity" | "create" | "issuer";

const UNIT = 10_000_000n;
const short = (id: string) => id.length > 14 ? `${id.slice(0, 6)}...${id.slice(-5)}` : id;

function units(value: bigint, decimals = 7, precision = 4) {
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const fraction = value % base;
  if (!fraction) return whole.toString();
  const digits = fraction.toString().padStart(decimals, "0").slice(0, precision).replace(/0+$/, "");
  return digits ? `${whole}.${digits}` : whole.toString();
}

function parseUnits(value: string) {
  const trimmed = value.trim();
  if (!trimmed || !/^\d*(\.\d*)?$/.test(trimmed)) return 0n;
  const [whole = "0", fraction = ""] = trimmed.split(".");
  if (fraction.length > 7) throw new Error("Use no more than 7 decimal places");
  return BigInt(whole || "0") * UNIT + BigInt(fraction.padEnd(7, "0") || "0");
}

export function App({ chain }: { chain: Chain | Error }) {
  if (chain instanceof Error) {
    return <main className="config-error"><ShieldIcon size={24} /><h1>Configuration needs attention</h1><p role="alert">{chain.message}</p></main>;
  }

  const { config, reader } = chain;
  const [tab, setTab] = useState<Tab>("swap");
  const [wallet, setWallet] = useState("");
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletError, setWalletError] = useState("");
  const [pools, setPools] = useState<PoolView[]>([]);
  const [poolLoading, setPoolLoading] = useState(false);
  const [chainError, setChainError] = useState("");
  const [selectedPool, setSelectedPool] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    isConnected().then((result) => {
      if (result.isConnected) getAddress().then((r) => { if (!r.error) setWallet(r.address); });
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!config.factoryId) return;
    let active = true;
    setPoolLoading(true);
    setChainError("");
    (async () => {
      try {
        const ids = await listPools(reader, config.factoryId!, 0, 50);
        const loaded = await Promise.all(ids.map(async (id): Promise<PoolView> => {
          const cfg = await poolConfig(reader, id);
          const [reserveA, reserveB] = await poolReserves(reader, id);
          const meta = async (token: string): Promise<AssetMeta> => {
            const [symbol, name, decimals] = await Promise.all([
              reader.call(token, "symbol").catch(() => "Asset"),
              reader.call(token, "name").catch(() => "Stellar asset"),
              reader.call(token, "decimals").catch(() => 7),
            ]);
            return { id: token, symbol: String(symbol), name: String(name), decimals: Number(decimals) };
          };
          const [assetA, assetB, cleared] = await Promise.all([
            meta(cfg.tokenA), meta(cfg.tokenB), poolCleared(reader, cfg.hook, id).catch(() => null),
          ]);
          return { id, config: cfg, reserveA, reserveB, cleared, assets: [assetA, assetB] };
        }));
        if (active) {
          setPools(loaded);
          setSelectedPool((current) => current || loaded[0]?.id || "");
        }
      } catch (e) {
        if (active) setChainError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setPoolLoading(false);
      }
    })();
    return () => { active = false; };
  }, [config.factoryId, reader, refresh]);

  const connect = async () => {
    setWalletBusy(true);
    setWalletError("");
    try {
      const result = await requestAccess();
      if (result.error) throw new Error(result.error.message);
      setWallet(result.address);
    } catch (e) {
      setWalletError(e instanceof Error ? e.message : String(e));
    } finally {
      setWalletBusy(false);
    }
  };

  const copyAddress = async () => {
    if (wallet) await navigator.clipboard?.writeText(wallet);
  };

  const selected = pools.find((pool) => pool.id === selectedPool) ?? pools[0];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setTab("swap")} aria-label="Permitswap home">
          <span className="brand-mark"><ShieldIcon size={18} /></span>
          <span>Permitswap</span>
        </button>

        <nav className="main-nav" aria-label="Main navigation">
          <button className={tab === "swap" ? "active" : ""} onClick={() => setTab("swap")}><SwapIcon />Swap</button>
          <button className={tab === "liquidity" ? "active" : ""} onClick={() => setTab("liquidity")}><span className="nav-glyph">≋</span>Liquidity</button>
          <button className={tab === "pools" ? "active" : ""} onClick={() => setTab("pools")}><span className="nav-glyph">◫</span>Pools</button>
          <button className={tab === "create" ? "active" : ""} onClick={() => setTab("create")}><span className="nav-glyph">＋</span>Create pool</button>
          <button className={tab === "issuer" ? "active mobile-issuer" : "mobile-issuer"} onClick={() => setTab("issuer")}><ShieldIcon />Issuer</button>
        </nav>

        <div className="sidebar-bottom">
          <button className={tab === "issuer" ? "issuer-link active" : "issuer-link"} onClick={() => setTab("issuer")}><ShieldIcon />Issuer console</button>
          <div className="network-pill"><span className="status-dot" />Testnet<span className="network-label">Stellar</span></div>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">STELLAR TESTNET</p>
            <h1>{tab === "swap" ? "Exchange" : tab === "pools" ? "Liquidity pools" : tab === "liquidity" ? "Manage liquidity" : tab === "create" ? "Create a pool" : "Issuer console"}</h1>
          </div>
          {wallet ? (
            <button className="wallet-button connected" onClick={copyAddress} title={wallet}>
              <span className="wallet-avatar">{wallet.slice(1, 3)}</span>
              <span>{short(wallet)}</span><CopyIcon />
            </button>
          ) : (
            <button className="wallet-button" onClick={connect} disabled={walletBusy}>{walletBusy ? "Opening wallet" : "Connect wallet"}</button>
          )}
        </header>

        <div className="intro-band"><div><span className="intro-kicker"><span className="status-dot" /> BUILT FOR PERMISSIONED MARKETS</span><h2>Liquidity with permission<br className="intro-break" /> built in.</h2><p>Trade and provide liquidity for regulated assets, using the authorization already managed by their issuers.</p></div><div className="intro-aside"><ShieldIcon size={24} /><span>ISSUER AUTHORIZATION</span><strong>Checked on-chain,<br />before you sign.</strong></div></div>

        {walletError && <div className="inline-alert error" role="alert">{walletError}</div>}

        {tab === "swap" && <SwapView chain={chain} pools={pools} selectedPool={selectedPool} setSelectedPool={setSelectedPool} wallet={wallet} connect={connect} />}
        {tab === "pools" && <PoolsView chain={chain} pools={pools} loading={poolLoading} error={chainError} onSelect={(id) => { setSelectedPool(id); setTab("swap"); }} refresh={() => setRefresh((n) => n + 1)} />}
        {tab === "liquidity" && <LiquidityView chain={chain} pools={pools} selectedPool={selectedPool} setSelectedPool={setSelectedPool} wallet={wallet} connect={connect} />}
        {tab === "create" && <CreatePoolView chain={chain} wallet={wallet} connect={connect} onCreated={(id) => { setSelectedPool(id); setRefresh((n) => n + 1); setTab("pools"); }} />}
        {tab === "issuer" && <IssuerView chain={chain} pools={pools} wallet={wallet} connect={connect} />}
      </main>
    </div>
  );
}

function SwapView({ chain, pools, selectedPool, setSelectedPool, wallet, connect }: { chain: Chain; pools: PoolView[]; selectedPool: string; setSelectedPool: (id: string) => void; wallet: string; connect: () => void }) {
  const pool = pools.find((item) => item.id === selectedPool) ?? pools[0];
  const [direction, setDirection] = useState(0);
  const [amount, setAmount] = useState("");
  const [quote, setQuote] = useState<SwapQuote | null>(null);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ hash: string; amountOut: bigint } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => { setQuote(null); setDiagnosis(null); setResult(null); setError(""); }, [selectedPool, direction]);

  useEffect(() => {
    if (!pool) return;
    let active = true;
    setQuote(null); setDiagnosis(null); setResult(null);
    const run = async () => {
      setError("");
      try {
        const parsed = amount ? parseUnits(amount) : 0n;
        if (parsed > 0n) {
          const tokenIn = pool.assets[direction]!.id;
          const next = await quoteSwap(chain.reader, pool.id, tokenIn, parsed);
          if (active) setQuote(next);
          if (wallet) {
            const check = await diagnoseSwap(chain.reader, pool.id, { sender: wallet, recipient: wallet, tokenIn });
            if (active) setDiagnosis(check);
          }
        } else if (wallet) {
          const tokenIn = pool.assets[direction]!.id;
          const check = await diagnoseSwap(chain.reader, pool.id, { sender: wallet, recipient: wallet, tokenIn });
          if (active) setDiagnosis(check);
        }
      } catch (e) { if (active) setError(e instanceof Error ? e.message : String(e)); }
    };
    const timer = window.setTimeout(run, 350);
    return () => { active = false; window.clearTimeout(timer); };
  }, [amount, pool, direction, wallet, chain.reader]);

  if (!pool) return <EmptyState title="Your market starts here" text="Connect a factory in your configuration to discover permissioned pools, or create one when your deployment is ready." />;

  const inAsset = pool.assets[direction]!;
  const outAsset = pool.assets[direction === 0 ? 1 : 0]!;

  const execute = async () => {
    if (!wallet) return connect();
    setBusy(true); setError(""); setResult(null);
    try {
      const amountIn = parseUnits(amount);
      const check = await diagnoseSwap(chain.reader, pool.id, { sender: wallet, recipient: wallet, tokenIn: inAsset.id });
      setDiagnosis(check);
      if (!check.ok) throw new Error("Authorization changed. Review the pre-flight details before signing.");
      const signer = xdrSigner(wallet, chain.config.network.passphrase, async (xdr) => {
        const response = await signTransaction(xdr, { networkPassphrase: chain.config.network.passphrase, address: wallet });
        if (response.error) throw new Error(response.error.message);
        return response.signedTxXdr;
      });
      const invoker = Invoker.forNetwork(chain.config.network, signer, { pool: pool.id, hook: pool.config.hook, lpToken: pool.config.lpToken });
      const res = await new PoolClient(pool.id, chain.reader, invoker).swap({ tokenIn: inAsset.id, amountIn, recipient: wallet, slippageBps: 50 });
      setResult(res);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return (
    <section className="trade-layout">
      <div className="trade-column">
        <div className="panel swap-panel">
          <div className="panel-heading"><div><p className="eyebrow">CONTRACT</p><h2>Swap assets</h2></div>
            <select aria-label="Pool" value={pool.id} onChange={(e) => setSelectedPool(e.target.value)}>
              {pools.map((item) => <option value={item.id} key={item.id}>{item.assets[0].symbol} / {item.assets[1].symbol}</option>)}
            </select>
          </div>

          <label className="amount-box">
            <span className="amount-label">You pay</span>
            <div className="amount-row">
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" aria-label="Amount to pay" />
              <span className="asset-chip"><span className="asset-dot">{inAsset.symbol.slice(0, 1)}</span>{inAsset.symbol}</span>
            </div>
          </label>

          <button className="swap-direction" onClick={() => setDirection((direction + 1) % 2)} aria-label="Reverse swap direction"><ArrowIcon /></button>

          <div className="amount-box">
            <span className="amount-label">You receive</span>
            <div className="amount-row">
              <strong>{quote ? units(quote.amountOut, outAsset.decimals) : "0.00"}</strong>
              <span className="asset-chip"><span className="asset-dot">{outAsset.symbol.slice(0, 1)}</span>{outAsset.symbol}</span>
            </div>
          </div>

          {quote && <div className="quote-grid">
            <span>Rate<strong>1 {inAsset.symbol} = {units((quote.amountOut * UNIT) / (quote.amountIn || 1n), outAsset.decimals, 6)} {outAsset.symbol}</strong></span>
            <span>Fee<strong>{quote.feeBps / 100}%</strong></span>
            <span>Price impact<strong>{units(quote.priceImpactBps, 2)}%</strong></span>
            <span>Minimum received<strong>{units((quote.amountOut * 9950n) / 10000n, outAsset.decimals)}</strong></span>
          </div>}

          {quote && <p className="quote-note">Estimate based on the pool fee. The hook may change the fee; your 0.5% slippage minimum protects the trade.</p>}
          {error && <div className="inline-alert error">{error}</div>}
          {result && <div className="success-card"><strong>Swap submitted</strong><a href={explorerUrl(chain.config, "tx", result.hash)} target="_blank" rel="noreferrer">View transaction <ArrowIcon size={14} /></a></div>}

          <button className="primary-button" disabled={busy || (Boolean(wallet) && (!diagnosis?.ok || !quote)) || !amount} onClick={execute}>
            {busy ? "Confirm in wallet" : !wallet ? "Connect wallet to swap" : diagnosis && !diagnosis.ok ? "Trade not available" : "Review swap"}
          </button>
        </div>
      </div>

      <aside className="preflight-column">
        <div className="pool-summary">
          <p className="eyebrow">POOL STATUS</p>
          <div className={pool.cleared === true ? "status-card clear" : "status-card waiting"}>
            <span className="status-icon"><ShieldIcon /></span>
            <div><strong>{pool.cleared === true ? "Issuer cleared" : pool.cleared === false ? "Waiting for issuer" : "Status unavailable"}</strong><p>{pool.cleared === true ? "Both assets may be held by this pool." : pool.cleared === false ? "The pool cannot hold the regulated asset yet." : "Could not read issuer clearance. Refresh to try again."}</p></div>
          </div>
          <div className="summary-row"><span>{inAsset.symbol} reserve</span><strong>{units(pool.assets[0].id === inAsset.id ? pool.reserveA : pool.reserveB, inAsset.decimals)}</strong></div>
          <div className="summary-row"><span>{outAsset.symbol} reserve</span><strong>{units(pool.assets[0].id === outAsset.id ? pool.reserveA : pool.reserveB, outAsset.decimals)}</strong></div>
          <div className="summary-row"><span>Pool fee</span><strong>{pool.config.feeBps / 100}%</strong></div>
          <a className="contract-link" href={explorerUrl(chain.config, "contract", pool.id)} target="_blank" rel="noreferrer">View pool contract <ArrowIcon size={14} /></a>
        </div>

        <DiagnosisCard diagnosis={diagnosis} wallet={wallet} />
      </aside>
    </section>
  );
}

function DiagnosisCard({ diagnosis, wallet }: { diagnosis: Diagnosis | null; wallet: string }) {
  if (!wallet) return <div className="preflight-card"><p className="eyebrow">PRE-FLIGHT</p><h3>Wallet not connected</h3><p>Connect a wallet to check issuer authorization before signing.</p></div>;
  if (!diagnosis) return <div className="preflight-card"><p className="eyebrow">PRE-FLIGHT</p><h3>Checking authorization</h3><div className="checking-line" /></div>;
  return (
    <div className={diagnosis.ok ? "preflight-card approved" : "preflight-card blocked"}>
      <p className="eyebrow">PRE-FLIGHT</p>
      <h3>{diagnosis.ok ? "Authorization checks passed" : "Authorization check failed"}</h3>
      {diagnosis.ok ? <p>No authorization problems were returned. The chain makes the final decision when you submit.</p> : diagnosis.problems.map((problem) => <p className="problem" key={problem.code}>{problem.message}</p>)}
    </div>
  );
}

function PoolsView({ chain, pools, loading, error, onSelect, refresh }: { chain: Chain; pools: PoolView[]; loading: boolean; error: string; onSelect: (id: string) => void; refresh: () => void }) {
  return (
    <section>
      <div className="section-toolbar"><div><p className="eyebrow">DISCOVER</p><h2>{pools.length} {pools.length === 1 ? "pool" : "pools"} found</h2></div><button className="secondary-button" onClick={refresh}>Refresh</button></div>
      {loading && <div className="loading-card">Reading the factory and pool contracts...</div>}
      {error && <div className="inline-alert error">Could not read pools: {error}</div>}
      {!loading && !error && pools.length === 0 && <EmptyState title="No pools in this factory" text="Create the first pool or configure VITE_FACTORY_ID for an existing deployment." />}
      <div className="pool-grid">
        {pools.map((pool) => (
          <article className="pool-card" key={pool.id}>
            <div className="pool-card-top"><div className="asset-pair"><span className="asset-orb first">{pool.assets[0].symbol.slice(0, 1)}</span><span className="asset-orb second">{pool.assets[1].symbol.slice(0, 1)}</span></div><span className={pool.cleared === true ? "mini-status clear" : "mini-status waiting"}>{pool.cleared === true ? "Cleared" : pool.cleared === false ? "Waiting" : "Unknown"}</span></div>
            <h3>{pool.assets[0].symbol} <span>/</span> {pool.assets[1].symbol}</h3>
            <p className="pool-name">{pool.assets[0].name} · {pool.assets[1].name}</p>
            <div className="reserve-grid"><div><span>Reserve</span><strong>{units(pool.reserveA, pool.assets[0].decimals)} {pool.assets[0].symbol}</strong></div><div><span>Reserve</span><strong>{units(pool.reserveB, pool.assets[1].decimals)} {pool.assets[1].symbol}</strong></div></div>
            <div className="pool-card-meta"><span>{pool.config.feeBps / 100}% fee</span><a href={explorerUrl(chain.config, "contract", pool.config.hook)} target="_blank" rel="noreferrer">Hook: {short(pool.config.hook)}</a></div>
            <button className="card-action" onClick={() => onSelect(pool.id)}>Open pool <ArrowIcon /></button>
          </article>
        ))}
      </div>
    </section>
  );
}

function LiquidityView({ chain, pools, selectedPool, setSelectedPool, wallet, connect }: { chain: Chain; pools: PoolView[]; selectedPool: string; setSelectedPool: (id: string) => void; wallet: string; connect: () => void }) {
  const pool = pools.find((item) => item.id === selectedPool) ?? pools[0];
  const [mode, setMode] = useState<"add" | "remove">("add");
  const [amountA, setAmountA] = useState("");
  const [amountB, setAmountB] = useState("");
  const [shares, setShares] = useState("");
  const [quote, setQuote] = useState<unknown>(null);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [balance, setBalance] = useState<bigint>(0n);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<string>("");

  useEffect(() => {
    if (!pool) return;
    let active = true;
    setQuote(null); setDiagnosis(null);
    const run = async () => {
      setError("");
      try {
        if (mode === "add") {
          const a = amountA ? parseUnits(amountA) : 0n;
          const b = amountB ? parseUnits(amountB) : 0n;
          if (a > 0n && b > 0n) { const next = await quoteAddLiquidity(chain.reader, pool.id, a, b); if (active) setQuote(next); }
          if (wallet) { const next = await diagnoseAddLiquidity(chain.reader, pool.id, { provider: wallet, lpRecipient: wallet }); if (active) setDiagnosis(next); }
        } else {
          const s = shares ? parseUnits(shares) : 0n;
          if (s > 0n) { const next = await quoteRemoveLiquidity(chain.reader, pool.id, s); if (active) setQuote(next); }
          if (wallet) { const next = await diagnoseRemoveLiquidity(chain.reader, pool.id, { owner: wallet, recipient: wallet }); if (active) setDiagnosis(next); }
        }
        if (wallet) { const next = await lpBalance(chain.reader, pool.config.lpToken, wallet); if (active) setBalance(next); }
      } catch (e) { if (active) setError(e instanceof Error ? e.message : String(e)); }
    };
    const timer = window.setTimeout(run, 300);
    return () => { active = false; window.clearTimeout(timer); };
  }, [pool, mode, amountA, amountB, shares, wallet, chain.reader]);

  if (!pool) return <EmptyState title="No pool selected" text="Create or discover a pool before managing liquidity." />;

  const signerCallback = (walletId: string) => xdrSigner(walletId, chain.config.network.passphrase, async (xdr) => {
    const response = await signTransaction(xdr, { networkPassphrase: chain.config.network.passphrase, address: walletId });
    if (response.error) throw new Error(response.error.message);
    return response.signedTxXdr;
  });

  const execute = async () => {
    if (!wallet) return connect();
    setBusy(true); setError(""); setResult("");
    try {
      const check = mode === "add"
        ? await diagnoseAddLiquidity(chain.reader, pool.id, { provider: wallet, lpRecipient: wallet })
        : await diagnoseRemoveLiquidity(chain.reader, pool.id, { owner: wallet, recipient: wallet });
      setDiagnosis(check);
      if (!check.ok) throw new Error("Authorization changed. Review the pre-flight details before signing.");
      const invoker = Invoker.forNetwork(chain.config.network, signerCallback(wallet), { pool: pool.id, hook: pool.config.hook, lpToken: pool.config.lpToken });
      const client = new PoolClient(pool.id, chain.reader, invoker);
      const res = mode === "add"
        ? await client.addLiquidity({ amountA: parseUnits(amountA), amountB: parseUnits(amountB), lpRecipient: wallet, slippageBps: 50 })
        : await client.removeLiquidity({ shares: parseUnits(shares), recipient: wallet, slippageBps: 50 });
      setResult(res.hash);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  const addQuote = quote as { amountA: bigint; amountB: bigint; shares: bigint } | null;
  const removeQuote = quote as RemoveLiquidityQuote | null;

  return (
    <section className="trade-layout">
      <div className="trade-column">
        <div className="panel swap-panel">
          <div className="panel-heading"><div><p className="eyebrow">POSITION</p><h2>Liquidity</h2></div><select value={pool.id} onChange={(e) => setSelectedPool(e.target.value)}>{pools.map((item) => <option key={item.id} value={item.id}>{item.assets[0].symbol} / {item.assets[1].symbol}</option>)}</select></div>
          <div className="segment-control"><button className={mode === "add" ? "active" : ""} onClick={() => setMode("add")}>Add</button><button className={mode === "remove" ? "active" : ""} onClick={() => setMode("remove")}>Remove</button></div>
          {mode === "add" ? <><label className="amount-box"><span className="amount-label">{pool.assets[0].symbol} amount</span><div className="amount-row"><input value={amountA} onChange={(e) => setAmountA(e.target.value)} placeholder="0.00" /><span className="asset-chip">{pool.assets[0].symbol}</span></div></label><label className="amount-box"><span className="amount-label">{pool.assets[1].symbol} amount</span><div className="amount-row"><input value={amountB} onChange={(e) => setAmountB(e.target.value)} placeholder="0.00" /><span className="asset-chip">{pool.assets[1].symbol}</span></div></label></> : <label className="amount-box"><span className="amount-label">LP shares to remove</span><div className="amount-row"><input value={shares} onChange={(e) => setShares(e.target.value)} placeholder="0.00" /><button className="max-button" onClick={() => setShares(units(balance))}>MAX</button></div></label>}
          {mode === "add" && addQuote && <div className="quote-grid"><span>LP shares<strong>{units(addQuote.shares)}</strong></span><span>{pool.assets[0].symbol}<strong>{units(addQuote.amountA, pool.assets[0].decimals)}</strong></span><span>{pool.assets[1].symbol}<strong>{units(addQuote.amountB, pool.assets[1].decimals)}</strong></span></div>}
          {mode === "remove" && removeQuote && <div className="quote-grid"><span>{pool.assets[0].symbol}<strong>{units(removeQuote.amountA, pool.assets[0].decimals)}</strong></span><span>{pool.assets[1].symbol}<strong>{units(removeQuote.amountB, pool.assets[1].decimals)}</strong></span></div>}
          {error && <div className="inline-alert error">{error}</div>}
          {result && <div className="success-card"><strong>Liquidity update submitted</strong><a href={explorerUrl(chain.config, "tx", result)} target="_blank" rel="noreferrer">View transaction <ArrowIcon size={14} /></a></div>}
          <button className="primary-button" disabled={busy || (Boolean(wallet) && (!diagnosis?.ok || !quote))} onClick={execute}>{busy ? "Confirm in wallet" : !wallet ? "Connect wallet" : diagnosis && !diagnosis.ok ? "Liquidity not available" : mode === "add" ? "Add liquidity" : "Remove liquidity"}</button>
        </div>
      </div>
      <aside className="preflight-column"><div className="pool-summary"><p className="eyebrow">YOUR POSITION</p><div className="position-value"><strong>{units(balance)}</strong><span>LP shares</span></div><div className="summary-row"><span>Pool share</span><strong>Live balance</strong></div></div><DiagnosisCard diagnosis={diagnosis} wallet={wallet} /></aside>
    </section>
  );
}

function CreatePoolView({ chain, wallet, connect, onCreated }: { chain: Chain; wallet: string; connect: () => void; onCreated: (id: string) => void }) {
  const [tokenA, setTokenA] = useState("");
  const [tokenB, setTokenB] = useState("");
  const [fee, setFee] = useState("30");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hash, setHash] = useState("");

  const create = async () => {
    if (!wallet) return connect();
    if (!chain.config.factoryId || !chain.config.hookId) { setError("Set VITE_FACTORY_ID and VITE_HOOK_ID for this deployment."); return; }
    setBusy(true); setError("");
    try {
      const signer = xdrSigner(wallet, chain.config.network.passphrase, async (xdr) => {
        const response = await signTransaction(xdr, { networkPassphrase: chain.config.network.passphrase, address: wallet });
        if (response.error) throw new Error(response.error.message);
        return response.signedTxXdr;
      });
      const invoker = Invoker.forNetwork(chain.config.network, signer, { factory: chain.config.factoryId, hook: chain.config.hookId });
      const factory = new FactoryClient(chain.config.factoryId, chain.reader, invoker);
      const result = await factory.createPool({ tokenA, tokenB, hook: chain.config.hookId, feeBps: Number(fee) });
      setHash(result.hash);
      onCreated(result.pool);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return <section className="form-layout"><div className="panel form-panel"><div className="panel-heading"><div><p className="eyebrow">FACTORY</p><h2>New pool parameters</h2></div></div><label className="field"><span>Asset A contract</span><input value={tokenA} onChange={(e) => setTokenA(e.target.value)} placeholder="C..." /></label><label className="field"><span>Asset B contract</span><input value={tokenB} onChange={(e) => setTokenB(e.target.value)} placeholder="C..." /></label><label className="field"><span>Pool fee, basis points</span><input type="number" min="0" max="1000" value={fee} onChange={(e) => setFee(e.target.value)} /></label>{error && <div className="inline-alert error">{error}</div>}{hash && <div className="success-card"><strong>Pool created</strong><a href={explorerUrl(chain.config, "tx", hash)} target="_blank" rel="noreferrer">View transaction <ArrowIcon size={14} /></a></div>}<button className="primary-button" disabled={busy || !tokenA || !tokenB} onClick={create}>{busy ? "Confirm in wallet" : wallet ? "Create pool" : "Connect wallet"}</button></div><aside className="preflight-column"><div className="preflight-card"><p className="eyebrow">HOOK</p><h3>Authorized trading</h3><p>{chain.config.hookId ? short(chain.config.hookId) : "Configure VITE_HOOK_ID"}</p><p>A regulated pool must be authorized by the issuer before it can hold assets.</p></div></aside></section>;
}

function IssuerView({ chain, pools, wallet, connect }: { chain: Chain; pools: PoolView[]; wallet: string; connect: () => void }) {
  const [asset, setAsset] = useState("");
  const [address, setAddress] = useState("");
  const [authorized, setAuthorized] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hash, setHash] = useState("");

  const execute = async () => {
    if (!wallet) return connect();
    setBusy(true); setError(""); setHash("");
    try {
      const signer = xdrSigner(wallet, chain.config.network.passphrase, async (xdr) => {
        const response = await signTransaction(xdr, { networkPassphrase: chain.config.network.passphrase, address: wallet });
        if (response.error) throw new Error(response.error.message);
        return response.signedTxXdr;
      });
      const invoker = Invoker.forNetwork(chain.config.network, signer);
      const result = await setAuthorization(invoker, asset, address, authorized);
      setHash(result.hash);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return <section className="form-layout"><div className="panel form-panel"><div className="panel-heading"><div><p className="eyebrow">AUTHORIZED ISSUER</p><h2>Update authorization</h2></div></div><label className="field"><span>Asset contract</span><input value={asset} onChange={(e) => setAsset(e.target.value)} placeholder="C..." /></label><label className="field"><span>Wallet or pool address</span><input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="G... or C..." /></label><div className="segment-control issuer-mode"><button className={authorized ? "active" : ""} onClick={() => setAuthorized(true)}>Authorize</button><button className={!authorized ? "active" : ""} onClick={() => setAuthorized(false)}>Revoke</button></div>{error && <div className="inline-alert error">{error}</div>}{hash && <div className="success-card"><strong>Authorization submitted</strong><a href={explorerUrl(chain.config, "tx", hash)} target="_blank" rel="noreferrer">View transaction <ArrowIcon size={14} /></a></div>}<button className="primary-button" disabled={busy || !asset || !address} onClick={execute}>{busy ? "Confirm in wallet" : wallet ? (authorized ? "Authorize address" : "Revoke address") : "Connect issuer wallet"}</button></div><aside className="preflight-column"><div className="pool-summary"><p className="eyebrow">DISCOVERED POOLS</p>{pools.map((pool) => <button className="pool-address-row" key={pool.id} onClick={() => setAddress(pool.id)}><span>{pool.assets[0].symbol}/{pool.assets[1].symbol}</span><strong>{short(pool.id)}</strong></button>)}{pools.length === 0 && <p>No pools loaded from the factory.</p>}</div></aside></section>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><ShieldIcon size={24} /><h2>{title}</h2><p>{text}</p></div>;
}
