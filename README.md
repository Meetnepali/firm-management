# Firm Management ERP

Multi-firm accounting, inventory and compliance platform for Indian SMEs. Design document: [`docs/design/`](docs/design/00-README.md). UI source of truth: `firm-management.pen`.

## Status

Web front end for the 13 designed screens plus an invoice register, invoice print, and day book, cash book, bank book, trial balance, GST and TDS reports. It runs on an in-browser stand-in for the API (`apps/web/src/mocks`) that keeps one set of books per firm in `localStorage`, so entries survive a reload and show up on every screen. There is no real backend yet: the NestJS API and PostgreSQL from the design document are not built. Structure and rules: [`docs/frontend-architecture.md`](docs/frontend-architecture.md).

For a demo: **Settings → Registration → Reset demo data** restores the sample books.

## Run

Requires Node 22. pnpm runs through corepack, so no global install is needed.

```sh
corepack pnpm install
corepack pnpm dev         # http://localhost:5173
corepack pnpm typecheck
corepack pnpm lint        # includes the layer rules
corepack pnpm test        # money, GST, domain rules, mock ledger, feature logic
corepack pnpm e2e         # browser walk-through of the demo flow (dev server must be running)
corepack pnpm build
```

Sign in with any email and a password of 4 or more characters, then pick a firm.

## Layout

See [`docs/frontend-architecture.md`](docs/frontend-architecture.md): `apps/web/src/{app,features,shared,mocks}` and `packages/{money,gst,domain,ui-tokens}`. Screens read and write only through the hooks in `shared/api`; swapping `mocks` for an HTTP client changes one file.

`apps/web/scripts/shot.mjs <route> <out.png>` screenshots a route at the design size; `scripts/pixdiff.mjs a.png b.png` compares two screenshots.
