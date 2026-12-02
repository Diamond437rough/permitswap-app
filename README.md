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

- `src/config.ts` reads and validates the environment.
- `src/chain.ts` builds the SDK `Reader` from it.
- `src/components/ChainStatus.tsx` reads the factory and shows the pool count. It exists to prove the SDK runs in a browser bundle, replace it with real screens.
- `test/` holds the config tests.

There is no wallet connection, routing, state library or styling yet. `@stellar/stellar-sdk` makes the bundle large, so split it if load time matters.
