import { writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
// the copy the permitswap sdk loads, a second install breaks instanceof checks
import {
  Asset,
  Keypair,
  Operation,
  rpc,
} from "../../permitswap-sdk/node_modules/@stellar/stellar-sdk/lib/esm/index.js";
import {
  FactoryClient,
  Invoker,
  PoolClient,
  Reader,
  TESTNET,
  assetContractId,
  deployPermitswap,
  ensureAssetContract,
  keypairSigner,
  mint,
  setAuthorization,
  setUpRegulatedIssuer,
} from "@permitswap/sdk";

const unit = 10_000_000n;
const wasmDir = resolve(
  process.env["PERMITSWAP_WASM_DIR"] ??
    "../permitswap-contracts/target/wasm32v1-none/release",
);
const wasm = (name: string) =>
  new Uint8Array(readFileSync(resolve(wasmDir, `permitswap_${name}.wasm`)));
const envFile = resolve(".env.seed");
const names = [
  "deployer",
  "issuer",
  "usdIssuer",
  "provider",
  "trader",
] as const;
if (process.argv.includes("--resume")) process.loadEnvFile(envFile);
const keys = Object.fromEntries(
  names.map((name) => [
    name,
    process.argv.includes("--resume")
      ? Keypair.fromSecret(process.env[`${name.toUpperCase()}_SECRET`]!)
      : Keypair.random(),
  ]),
) as Record<(typeof names)[number], Keypair>;
if (!process.argv.includes("--resume")) {
  writeFileSync(
    envFile,
    Object.entries(keys)
      .map(([name, key]) => `${name.toUpperCase()}_SECRET=${key.secret()}`)
      .join("\n") + "\n",
    { mode: 0o600, flag: "wx" },
  );
}
const as = (key: Keypair) => Invoker.forNetwork(TESTNET, keypairSigner(key));
const reader = Reader.forNetwork(TESTNET);
const server = new rpc.Server(TESTNET.rpcUrl);
const sleep = (ms: number) =>
  new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

async function fund(key: Keypair) {
  try {
    await server.getAccount(key.publicKey());
    return;
  } catch {
    /* fund a new account */
  }
  let ok = false;
  for (let attempt = 0; attempt < 6 && !ok; attempt++) {
    try {
      ok = (
        await fetch(`https://friendbot.stellar.org/?addr=${key.publicKey()}`)
      ).ok;
    } catch {
      /* retry */
    }
    if (!ok) await sleep(2000 * (attempt + 1));
  }
  if (!ok) throw new Error("Friendbot could not fund an account");
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      await server.getAccount(key.publicKey());
      return;
    } catch {
      await sleep(1500);
    }
  }
  throw new Error("The RPC did not see a funded account");
}

let stage = "funding accounts";
async function main() {
  for (const key of Object.values(keys)) await fund(key);
  stage = "deploying contracts";
  const deployment = await deployPermitswap(
    as(keys.deployer),
    {
      pool: wasm("pool"),
      lpToken: wasm("lp_token"),
      sacAuthHook: wasm("sac_auth_hook"),
      factory: wasm("factory"),
    },
    "testnet",
  );
  const rwa = new Asset("RWA", keys.issuer.publicKey());
  const usd = new Asset("USDX", keys.usdIssuer.publicKey());
  const rwaId = assetContractId(rwa, TESTNET.passphrase);
  const usdId = assetContractId(usd, TESTNET.passphrase);
  stage = "setting up assets";
  stage = "setting issuer flags";
  await setUpRegulatedIssuer(as(keys.issuer));
  stage = "creating the regulated asset contract";
  await ensureAssetContract(as(keys.issuer), reader, rwa, TESTNET.passphrase);
  stage = "creating the USD asset contract";
  await ensureAssetContract(
    as(keys.usdIssuer),
    reader,
    usd,
    TESTNET.passphrase,
  );
  stage = "funding holders";
  for (const holder of [keys.provider, keys.trader]) {
    await as(holder).submit(
      Operation.changeTrust({ asset: rwa }),
      Operation.changeTrust({ asset: usd }),
    );
    await setAuthorization(as(keys.issuer), rwaId, holder.publicKey(), true);
    await mint(as(keys.issuer), rwaId, holder.publicKey(), 10_000n * unit);
    await mint(as(keys.usdIssuer), usdId, holder.publicKey(), 10_000n * unit);
  }
  stage = "creating the pool";
  const factory = FactoryClient.fromDeployment(
    deployment,
    reader,
    as(keys.deployer),
  );
  const created = await factory.createPool({
    tokenA: rwaId,
    tokenB: usdId,
    hook: deployment.sacAuthHook,
    feeBps: 30,
  });
  await setAuthorization(as(keys.issuer), rwaId, created.pool, true);
  stage = "adding liquidity";
  await new PoolClient(created.pool, reader, as(keys.provider)).addLiquidity({
    amountA: 5_000n * unit,
    amountB: 5_000n * unit,
  });
  console.log(
    `VITE_FACTORY_ID=${deployment.factory}\nVITE_HOOK_ID=${deployment.sacAuthHook}`,
  );
  console.log(`Pool: ${created.pool}\nRWA: ${rwaId}\nUSDX: ${usdId}`);
  console.log(
    "Accounts saved to .env.seed. Import the trader or issuer into Freighter.",
  );
}

main().catch(() => {
  console.error(
    `Seed failed while ${stage}. Accounts remain in .env.seed; inspect the testnet state before retrying.`,
  );
  process.exitCode = 1;
});
