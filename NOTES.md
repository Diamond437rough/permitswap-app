# SDK requests

- Add `transferLpShares(pool: string, recipient: string, shares: bigint): Promise<InvokeResult>`
  with authorization diagnostics for LP share transfers.
- Export `deployPermitswap` from the package entry point for testnet setup scripts.
- Return completed transaction hashes and the middle-asset amount if
  `Router.swap` fails after its first hop.
