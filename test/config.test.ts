import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { ConfigError, explorerUrl, loadConfig } from "../src/config";

const contract = () => StrKey.encodeContract(Keypair.random().rawPublicKey());

describe("loadConfig", () => {
  it("defaults to the public testnet with nothing configured", () => {
    const c = loadConfig({});
    expect(c.network.name).toBe("testnet");
    expect(c.network.rpcUrl).toBe("https://soroban-testnet.stellar.org");
    expect(c.factoryId).toBeUndefined();
    expect(c.hookId).toBeUndefined();
  });

  it("reads contract ids and an rpc override", () => {
    const factory = contract();
    const hook = contract();
    const c = loadConfig({
      VITE_FACTORY_ID: factory,
      VITE_HOOK_ID: ` ${hook} `,
      VITE_RPC_URL: "https://rpc.example",
    });
    expect(c.factoryId).toBe(factory);
    expect(c.hookId).toBe(hook);
    expect(c.network.rpcUrl).toBe("https://rpc.example");
    expect(c.network.name).toBe("testnet");
  });

  it("rejects values that are not contract ids", () => {
    expect(() =>
      loadConfig({ VITE_FACTORY_ID: Keypair.random().publicKey() }),
    ).toThrow(ConfigError);
    expect(() => loadConfig({ VITE_HOOK_ID: "nope" })).toThrow("VITE_HOOK_ID");
  });

  it("rejects networks outside the testnet scope", () => {
    expect(() =>
      loadConfig({
        VITE_NETWORK: "mainnet",
        VITE_RPC_URL: "https://rpc.example",
      }),
    ).toThrow("VITE_NETWORK must be testnet");
    expect(() => loadConfig({ VITE_NETWORK: "futurenet" })).toThrow(
      "VITE_NETWORK must be testnet",
    );
  });
});

describe("explorerUrl", () => {
  it("builds links for the configured network", () => {
    const c = loadConfig({});
    expect(explorerUrl(c, "tx", "abc")).toBe(
      "https://stellar.expert/explorer/testnet/tx/abc",
    );
    expect(explorerUrl(c, "contract", "C1")).toBe(
      "https://stellar.expert/explorer/testnet/contract/C1",
    );
  });
});
