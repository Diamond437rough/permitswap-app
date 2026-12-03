import { useEffect, useState } from "react";
import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import { Invoker, diagnoseLpTransfer, type Diagnosis } from "@permitswap/sdk";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { parseUnits } from "../lib/amounts";
import { transactionMessage } from "../lib/trading";
import { walletSigner } from "../lib/wallet";

export function ShareTransfer({
  chain,
  pool,
  lpToken,
  wallet,
  networkOk,
  refresh,
}: {
  chain: Chain;
  pool: string;
  lpToken: string;
  wallet: string;
  networkOk: boolean;
  refresh: () => void;
}) {
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [error, setError] = useState("");
  const [hash, setHash] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDiagnosis(null);
    if (!wallet || !to) return;
    let active = true;
    const timer = window.setTimeout(() => {
      diagnoseLpTransfer(chain.reader, pool, { from: wallet, to })
        .then((check) => {
          if (active) {
            setDiagnosis(check);
            setError("");
          }
        })
        .catch(() => {
          if (active)
            setError("Enter a valid recipient address to check authorization.");
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [chain.reader, pool, wallet, to]);

  async function submit() {
    setBusy(true);
    setError("");
    setHash("");
    try {
      const value = parseUnits(amount);
      if (value <= 0n) throw new Error("Enter an amount greater than zero.");
      const check = await diagnoseLpTransfer(chain.reader, pool, {
        from: wallet,
        to,
      });
      setDiagnosis(check);
      if (!check.ok)
        throw new Error("Authorization changed. Review the reasons below.");
      const invoker = Invoker.forNetwork(
        chain.config.network,
        walletSigner(wallet, chain.config.network.passphrase),
        { pool, lpToken },
      );
      const result = await invoker.invoke(lpToken, "transfer", [
        new Address(wallet).toScVal(),
        new Address(to).toScVal(),
        nativeToScVal(value, { type: "i128" }),
      ]);
      setHash(result.hash);
      refresh();
    } catch (e) {
      setError(transactionMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel form-panel transfer-panel">
      <p className="eyebrow">LP SHARES</p>
      <h2>Transfer shares</h2>
      <p>
        Both wallets must be authorized for both assets before shares can move.
      </p>
      <label className="field">
        <span>Recipient address</span>
        <input
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="G... or C..."
        />
      </label>
      <label className="field">
        <span>Shares to send</span>
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          placeholder="0.00"
        />
      </label>
      {diagnosis && (
        <div
          className={
            diagnosis.ok ? "preflight-card approved" : "preflight-card blocked"
          }
        >
          <h3>
            {diagnosis.ok
              ? "Authorization checks passed"
              : "Transfer will be refused"}
          </h3>
          {diagnosis.problems.map((problem, index) => (
            <p key={index}>{problem.message}</p>
          ))}
        </div>
      )}
      {error && (
        <div
          className={
            error === "Cancelled in wallet."
              ? "inline-alert"
              : "inline-alert error"
          }
          role="alert"
        >
          {error}
        </div>
      )}
      {hash && (
        <p>
          <a
            href={explorerUrl(chain.config, "tx", hash)}
            target="_blank"
            rel="noreferrer"
          >
            View transfer
          </a>
        </p>
      )}
      <button
        className="primary-button"
        disabled={busy || !wallet || !networkOk || !diagnosis?.ok || !amount}
        onClick={submit}
      >
        {busy ? "Confirm in wallet" : "Send shares"}
      </button>
    </div>
  );
}
