# Design

Permitswap presents regulated liquidity as infrastructure, not as a generic token exchange. The interface uses a light institutional palette, compact information density and explicit authorization states so compliance status stays visible in the primary workflow.

## Structure

A dark navigation rail separates trading, liquidity, pool discovery, pool creation and issuer actions. A short introduction keeps the issuer permission model visible across the app. The exchange keeps the quote and wallet state in one panel, with pool status and pre-flight results beside it. On smaller screens the rail becomes a bottom navigation bar.

## Language and hierarchy

Asset codes and names come from live contract metadata. Contract addresses remain available through short forms and Stellar Expert links. Pool waiting, cleared and refused states use distinct but restrained treatments. The interface does not imply trade history, TVL or price trends that the SDK cannot derive.

## State

Chain reads use the SDK Reader. Quotes come from SDK integer math. Swaps and liquidity use SDK PoolClient operations and Freighter signing. Authorization diagnostics remain visible before a submit button becomes actionable. Testnet is labeled in the shell, and missing deployments show configuration or empty states rather than fabricated data.

## Visual system

The palette pairs a deep green navigation rail with pale green surfaces and amber waiting or refusal states. Rounded panels are deliberately shallow, with thin borders and low shadows, to keep the interface credible alongside financial and compliance tools. Motion is limited to state changes and wallet feedback.
