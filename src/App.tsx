import { useEffect, useState } from "react";
import { getAddress, isConnected } from "@stellar/freighter-api";
import {
  connectWallet,
  markDisconnected,
  walletOnNetwork,
  wasDisconnected,
} from "./lib/wallet";
import type { Chain } from "./chain";
import { CopyIcon, PowerIcon, ShieldIcon, SwapIcon } from "./components/Icons";
import { ToastProvider, useToast } from "./components/Toasts";

type Tab = "swap" | "pools" | "liquidity" | "create" | "issuer";

import { usePools } from "./lib/usePools";
import { short } from "./lib/amounts";
import { SwapView } from "./views/SwapView";
import { LiquidityView } from "./views/LiquidityView";
import { PoolsView } from "./views/PoolsView";
import { CreatePoolView } from "./views/CreatePoolView";
import { IssuerView } from "./views/IssuerView";

export function App({ chain }: { chain: Chain | Error }) {
  if (chain instanceof Error) {
    return (
      <main className="config-error">
        <ShieldIcon size={24} />
        <h1>Configuration needs attention</h1>
        <p role="alert">{chain.message}</p>
      </main>
    );
  }
  return (
    <ToastProvider>
      <AppContent chain={chain} />
    </ToastProvider>
  );
}

const VALID_TABS: Tab[] = ["swap", "pools", "liquidity", "create", "issuer"];

function readUrlTab(): Tab {
  try {
    const t = new URLSearchParams(window.location.search).get("tab");
    return VALID_TABS.includes(t as Tab) ? (t as Tab) : "swap";
  } catch {
    return "swap";
  }
}

function readUrlPool(): string {
  try {
    return new URLSearchParams(window.location.search).get("pool") ?? "";
  } catch {
    return "";
  }
}

function AppContent({ chain }: { chain: Chain }) {
  const { config, reader } = chain;
  const notify = useToast();
  const [tab, setTab] = useState<Tab>(readUrlTab);
  const [wallet, setWallet] = useState("");
  const [walletBusy, setWalletBusy] = useState(false);
  const [networkOk, setNetworkOk] = useState(false);
  const [walletError, setWalletError] = useState("");
  const [selectedPool, setSelectedPool] = useState(readUrlPool);
  const [refresh, setRefresh] = useState(0);
  const {
    pools,
    loading: poolLoading,
    error: chainError,
  } = usePools(reader, config.factoryId, refresh);

  // sync tab and pool to URL for shareability
  useEffect(() => {
    try {
      const params = new URLSearchParams();
      params.set("tab", tab);
      if (selectedPool) params.set("pool", selectedPool);
      window.history.replaceState(null, "", `?${params}`);
    } catch {}
  }, [tab, selectedPool]);

  // auto-refresh pools every 30 seconds
  useEffect(() => {
    const id = window.setInterval(() => setRefresh((n) => n + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (wasDisconnected()) return;
    isConnected()
      .then((result) => {
        if (result.isConnected)
          getAddress().then((r) => {
            if (!r.error) setWallet(r.address);
          });
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!wallet) {
      setNetworkOk(false);
      return;
    }
    let active = true;
    const check = () =>
      walletOnNetwork(config.network.passphrase)
        .then((ok) => {
          if (active) setNetworkOk(ok);
        })
        .catch(() => {
          if (active) setNetworkOk(false);
        });
    void check();
    const timer = window.setInterval(check, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [wallet, config.network.passphrase]);

  useEffect(() => {
    if (!selectedPool && pools[0]) setSelectedPool(pools[0].id);
  }, [pools, selectedPool]);

  const connect = async () => {
    setWalletBusy(true);
    setWalletError("");
    try {
      setWallet(await connectWallet());
      markDisconnected(false);
    } catch (e) {
      setWalletError(e instanceof Error ? e.message : String(e));
    } finally {
      setWalletBusy(false);
    }
  };

  const copyAddress = async () => {
    if (!wallet) return;
    await navigator.clipboard?.writeText(wallet);
    notify({ tone: "info", title: "Address copied" });
  };

  const disconnect = () => {
    markDisconnected(true);
    setWallet("");
    setWalletError("");
    notify({
      tone: "info",
      title: "Wallet disconnected",
      detail:
        "Connect again any time. To remove this site's access entirely, do it in Freighter's settings.",
    });
  };

  const selected = pools.find((pool) => pool.id === selectedPool) ?? pools[0];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button
          className="brand"
          onClick={() => setTab("swap")}
          aria-label="Permitswap home"
        >
          <span className="brand-mark">
            <ShieldIcon size={18} />
          </span>
          <span>Permitswap</span>
        </button>

        <nav className="main-nav" aria-label="Main navigation">
          <button
            className={tab === "swap" ? "active" : ""}
            onClick={() => setTab("swap")}
          >
            <SwapIcon />
            Swap
          </button>
          <button
            className={tab === "liquidity" ? "active" : ""}
            onClick={() => setTab("liquidity")}
          >
            <span className="nav-glyph">≋</span>Liquidity
          </button>
          <button
            className={tab === "pools" ? "active" : ""}
            onClick={() => setTab("pools")}
          >
            <span className="nav-glyph">◫</span>Pools
          </button>
          <button
            className={tab === "create" ? "active" : ""}
            onClick={() => setTab("create")}
          >
            <span className="nav-glyph">＋</span>Create pool
          </button>
          <button
            className={
              tab === "issuer" ? "active mobile-issuer" : "mobile-issuer"
            }
            onClick={() => setTab("issuer")}
          >
            <ShieldIcon />
            Issuer
          </button>
        </nav>

        <div className="sidebar-bottom">
          <button
            className={tab === "issuer" ? "issuer-link active" : "issuer-link"}
            onClick={() => setTab("issuer")}
          >
            <ShieldIcon />
            Issuer console
          </button>
          <div className="network-pill">
            <span className="status-dot" />
            Testnet<span className="network-label">Stellar</span>
          </div>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">STELLAR TESTNET</p>
            <h1>
              {tab === "swap"
                ? "Exchange"
                : tab === "pools"
                  ? "Liquidity pools"
                  : tab === "liquidity"
                    ? "Manage liquidity"
                    : tab === "create"
                      ? "Create a pool"
                      : "Issuer console"}
            </h1>
          </div>
          {wallet ? (
            <div className="wallet-group">
              <button
                className="wallet-button connected"
                onClick={copyAddress}
                title={wallet}
              >
                <span className="wallet-avatar">{wallet.slice(1, 3)}</span>
                <span>{short(wallet)}</span>
                <CopyIcon />
              </button>
              <button
                className="wallet-disconnect"
                onClick={disconnect}
                aria-label="Disconnect wallet"
              >
                <PowerIcon />
                <span>Disconnect</span>
              </button>
            </div>
          ) : (
            <button
              className="wallet-button"
              onClick={connect}
              disabled={walletBusy}
            >
              {walletBusy ? "Opening wallet" : "Connect wallet"}
            </button>
          )}
        </header>

        <div className="intro-band">
          <div>
            <span className="intro-kicker">
              <span className="status-dot" /> BUILT FOR PERMISSIONED MARKETS
            </span>
            <h2>
              Liquidity with permission
              <br className="intro-break" /> built in.
            </h2>
            <p>
              Trade and provide liquidity for regulated assets, using the
              authorization already managed by their issuers.
            </p>
          </div>
          <div className="intro-aside">
            <ShieldIcon size={24} />
            <span>ISSUER AUTHORIZATION</span>
            <strong>
              Checked on-chain,
              <br />
              before you sign.
            </strong>
          </div>
        </div>

        {wallet && !networkOk && (
          <div className="inline-alert error" role="alert">
            Switch your wallet to Stellar testnet before signing.
          </div>
        )}
        {walletError && (
          <div className="inline-alert error" role="alert">
            {walletError}
          </div>
        )}

        {tab === "swap" && (
          <SwapView
            chain={chain}
            pools={pools}
            selectedPool={selectedPool}
            setSelectedPool={setSelectedPool}
            wallet={wallet}
            networkOk={networkOk}
            connect={connect}
            refresh={() => setRefresh((n) => n + 1)}
          />
        )}
        {tab === "pools" && (
          <PoolsView
            chain={chain}
            pools={pools}
            loading={poolLoading}
            error={chainError}
            onSelect={(id) => {
              setSelectedPool(id);
              setTab("swap");
            }}
            refresh={() => setRefresh((n) => n + 1)}
          />
        )}
        {tab === "liquidity" && (
          <LiquidityView
            chain={chain}
            pools={pools}
            selectedPool={selectedPool}
            setSelectedPool={setSelectedPool}
            wallet={wallet}
            networkOk={networkOk}
            connect={connect}
            refresh={() => setRefresh((n) => n + 1)}
          />
        )}
        {tab === "create" && (
          <CreatePoolView
            chain={chain}
            wallet={wallet}
            networkOk={networkOk}
            connect={connect}
            onCreated={(id) => {
              setSelectedPool(id);
              setRefresh((n) => n + 1);
            }}
          />
        )}
        {tab === "issuer" && (
          <IssuerView
            chain={chain}
            pools={pools}
            wallet={wallet}
            networkOk={networkOk}
            connect={connect}
            refresh={() => setRefresh((n) => n + 1)}
          />
        )}
      </main>
    </div>
  );
}
