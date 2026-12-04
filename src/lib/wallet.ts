import {
  getAddress,
  getNetworkDetails,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";
import { xdrSigner } from "@permitswap/sdk";

export function matchesNetwork(
  walletPassphrase: string,
  expectedPassphrase: string,
): boolean {
  return walletPassphrase === expectedPassphrase;
}

export async function walletOnNetwork(
  expectedPassphrase: string,
): Promise<boolean> {
  const result = await getNetworkDetails();
  if (result.error) throw new Error(result.error.message);
  return matchesNetwork(result.networkPassphrase, expectedPassphrase);
}

export async function connectWallet(): Promise<string> {
  const result = await requestAccess();
  if (result.error) throw new Error(result.error.message);
  return result.address;
}

export function walletSigner(address: string, passphrase: string) {
  return xdrSigner(address, passphrase, async (xdr) => {
    if (!(await walletOnNetwork(passphrase))) {
      throw new Error("Switch your wallet to Stellar testnet before signing.");
    }
    const current = await getAddress();
    if (current.error || current.address !== address) {
      throw new Error("Your wallet account changed. Reconnect before signing.");
    }
    const result = await signTransaction(xdr, {
      networkPassphrase: passphrase,
      address,
    });
    if (result.error) throw new Error(result.error.message);
    return result.signedTxXdr;
  });
}

const DISCONNECTED_KEY = "permitswap.disconnected";

// Freighter has no disconnect call, so the app remembers the choice itself
export function wasDisconnected(
  storage: Pick<Storage, "getItem"> | undefined = safeStorage(),
): boolean {
  return storage?.getItem(DISCONNECTED_KEY) === "1";
}

export function markDisconnected(
  gone: boolean,
  storage: Pick<Storage, "setItem" | "removeItem"> | undefined = safeStorage(),
): void {
  if (gone) storage?.setItem(DISCONNECTED_KEY, "1");
  else storage?.removeItem(DISCONNECTED_KEY);
}

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
