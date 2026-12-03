import type { Diagnosis } from "@permitswap/sdk";
import { CANCELLED_MESSAGE } from "../lib/trading";
import { ShieldIcon } from "./Icons";

export function DiagnosisCard({
  diagnosis,
  wallet,
  failed = false,
}: {
  failed?: boolean;
  diagnosis: Diagnosis | null;
  wallet: string;
}) {
  if (!wallet)
    return (
      <div className="preflight-card">
        <p className="eyebrow">PRE-FLIGHT</p>
        <h3>Wallet not connected</h3>
        <p>Connect a wallet to check issuer authorization before signing.</p>
      </div>
    );
  if (!diagnosis && failed)
    return (
      <div className="preflight-card blocked">
        <p className="eyebrow">PRE-FLIGHT</p>
        <h3>Authorization unavailable</h3>
        <p>Check the connection and try again before signing.</p>
      </div>
    );
  if (!diagnosis)
    return (
      <div className="preflight-card">
        <p className="eyebrow">PRE-FLIGHT</p>
        <h3>Checking authorization</h3>
        <div className="checking-line" />
      </div>
    );
  return (
    <div
      className={
        diagnosis.ok ? "preflight-card approved" : "preflight-card blocked"
      }
    >
      <p className="eyebrow">PRE-FLIGHT</p>
      <h3>
        {diagnosis.ok
          ? "Authorization checks passed"
          : "Authorization check failed"}
      </h3>
      {diagnosis.ok ? (
        <p>
          No authorization problems were returned. The chain makes the final
          decision when you submit.
        </p>
      ) : (
        diagnosis.problems.map((problem, index) => (
          <p className="problem" key={`${problem.code}-${index}`}>
            {problem.message}
          </p>
        ))
      )}
    </div>
  );
}

export function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty-state">
      <ShieldIcon size={24} />
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}

// a rejected signature is the user's choice, so it is not styled as a failure
export function ErrorNote({ message }: { message: string }) {
  const cancelled = message === CANCELLED_MESSAGE;
  return (
    <div
      className={cancelled ? "inline-alert" : "inline-alert error"}
      role="alert"
    >
      {message}
    </div>
  );
}
