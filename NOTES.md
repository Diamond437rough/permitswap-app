# SDK requests

- Add `transferLpShares(pool, recipient, shares)` with quote-independent authorization diagnostics and typed transaction results.
- Export `deployPermitswap` from the package entry point for testnet setup scripts.
- Return completed transaction hashes and the middle-asset amount if `Router.swap` fails after its first hop.
