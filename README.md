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
