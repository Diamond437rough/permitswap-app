# SDK requests

- Add `transferLpShares(pool: string, recipient: string, shares: bigint): Promise<InvokeResult>`
  with authorization diagnostics for LP share transfers.
- Return completed transaction hashes and the middle-asset amount if
  `Router.swap` fails after its first hop.
