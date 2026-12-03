import type { Diagnosis } from "@permitswap/sdk";
import { ShieldIcon } from "./Icons";

export function DiagnosisCard({
  diagnosis,
  wallet,
}: {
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
        diagnosis.problems.map((problem) => (
          <p className="problem" key={problem.code}>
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
