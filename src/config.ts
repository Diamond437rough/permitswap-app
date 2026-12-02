import { StrKey } from "@stellar/stellar-sdk";
import { TESTNET, mainnet, type NetworkConfig } from "@permitswap/sdk";

export interface AppConfig {
  network: NetworkConfig;
  /** the factory pools are listed from, unset until a deployment is configured */
  factoryId: string | undefined;
  /** the hook new pools are created with */
  hookId: string | undefined;
  explorerBase: string;
}

export class ConfigError extends Error {}

type Env = Record<string, string | undefined>;

function contractId(env: Env, key: string): string | undefined {
  const value = env[key]?.trim();
  if (!value) return undefined;
  if (!StrKey.isValidContract(value)) throw new ConfigError(`${key} is not a contract id`);
  return value;
}

export function loadConfig(env: Env): AppConfig {
  const name = env["VITE_NETWORK"]?.trim() || "testnet";
  const rpcUrl = env["VITE_RPC_URL"]?.trim();

  let network: NetworkConfig;
  let explorerBase: string;
  if (name === "testnet") {
    network = rpcUrl ? { ...TESTNET, rpcUrl } : TESTNET;
    explorerBase = "https://stellar.expert/explorer/testnet";
  } else if (name === "mainnet") {
    if (!rpcUrl) throw new ConfigError("mainnet needs VITE_RPC_URL, there is no public default");
    network = mainnet(rpcUrl);
    explorerBase = "https://stellar.expert/explorer/public";
  } else {
    throw new ConfigError(`VITE_NETWORK must be testnet or mainnet, got ${name}`);
  }

  return {
    network,
    factoryId: contractId(env, "VITE_FACTORY_ID"),
    hookId: contractId(env, "VITE_HOOK_ID"),
    explorerBase,
  };
}

export function explorerUrl(
  config: Pick<AppConfig, "explorerBase">,
  kind: "contract" | "tx" | "account",
  id: string,
): string {
  return `${config.explorerBase}/${kind}/${id}`;
}
