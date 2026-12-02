# permitswap-app

Web app for creating permitswap pools and swapping regulated assets on Stellar. It talks to the chain through `permitswap-sdk`, with no backend of its own.

Work in progress.

## Stack

Vite, React 19 and TypeScript. State is plain React for now. Tests run on Vitest.

## Running it

The SDK is not published, it is linked from the sibling folder, so build it first:

```sh
cd ../permitswap-sdk && pnpm install && pnpm build
cd ../permitswap-app && pnpm install
pnpm dev
```

| Script | What it does |
|---|---|
| `pnpm dev` | dev server |
| `pnpm build` | typecheck, then production build into `dist/` |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest |

## Configuration

Copy `.env.example` to `.env.local` and set what you need. Everything is read at build time.

| Variable | Meaning |
|---|---|
| `VITE_NETWORK` | `testnet` (default) or `mainnet`. Mainnet has no public RPC default, so it needs `VITE_RPC_URL` |
| `VITE_RPC_URL` | Soroban RPC endpoint, defaults to the public testnet one |
| `VITE_FACTORY_ID` | the factory pools are listed from |
| `VITE_HOOK_ID` | the hook new pools are created with |

A bad value shows up as a message on the page instead of a blank screen.

## What is here

- Live factory pool discovery and pool status reads.
- Freighter wallet connection and SDK XDR signing.
- Swap, add-liquidity and remove-liquidity quote surfaces.
- SDK authorization diagnostics before transactions.
- Factory pool creation and issuer authorization actions.
- Responsive pool, liquidity and issuer views.
- `src/chain.ts` builds the SDK Reader from environment configuration.
- `test/` holds configuration tests.

The app intentionally does not add charts, historical volume or TVL. Its numeric pool state comes only from live contract reads and SDK quotes.

There is no wallet connection beyond Freighter, no routing state library and no backend. `@stellar/stellar-sdk` makes the bundle large, so the production build warns when chunk splitting could improve load time.
