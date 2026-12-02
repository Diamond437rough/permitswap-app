import { Reader } from "@permitswap/sdk";
import { loadConfig, type AppConfig } from "./config";

export interface Chain {
  config: AppConfig;
  reader: Reader;
}

export function createChain(env: Record<string, string | undefined>): Chain {
  const config = loadConfig(env);
  return { config, reader: Reader.forNetwork(config.network) };
}
