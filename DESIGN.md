# Design

Permitswap presents regulated liquidity as infrastructure. The interface keeps
issuer authorization visible in the main workflow and uses live contract reads
instead of invented market history or volume.

## Structure

A dark navigation rail separates trading, liquidity, pool discovery, pool
creation and issuer actions. A short introduction explains the permission model.
The exchange places the quote beside pool status and pre-flight results. On
smaller screens the rail becomes a bottom navigation bar that includes issuer
access. Individual screens live in `src/views`; shared controls and state live
in `src/components` and `src/lib`.

## Language and hierarchy

Asset codes and names come from contract metadata. Short addresses link to
Stellar Expert. Waiting, unknown and refused states have distinct treatments.
Position values derive from LP balances, total supply and current reserves.
Automatic routes identify the pools used and explain the risk of two separate
transactions before signing.

## State and visual system

The SDK Reader supplies chain data and quotes. Freighter signs transactions
only on the configured testnet, and authorization diagnostics run before a
submission. A deep green navigation rail, pale green surfaces and restrained
amber notices give status a clear hierarchy. Thin borders, generous spacing and
low shadows keep amounts and addresses readable. Motion is limited to state
changes and wallet feedback.
