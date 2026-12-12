# Front-end architecture (web)

How `apps/web` is organised, and the rules that keep it that way. It follows chapter 12.3 of the design
document; where it differs, the difference is listed at the end.

The web app has **no server yet**. A stand-in for the API runs inside the browser (`src/mocks`). The app talks
to it only through `src/shared/api`, so replacing it with the real NestJS API later changes one file.

## 1. Layers

```
app  →  features  →  shared  →  packages (@fm/*)
                        └─ shared/api/client.ts  →  mocks   (the only way in)
```

| Layer | Folder | Holds | May import |
|---|---|---|---|
| App shell | `src/app` | router, guards, layouts, sidebar, providers | features, shared, packages |
| Features | `src/features/<name>` | pages and their components, feature-local state | its own folder, shared, packages |
| Shared | `src/shared` | API hooks, UI kit, form controls, pickers, shortcuts, session, helpers | shared, packages |
| Mock backend | `src/mocks` | seed data, the in-browser database, ledger engine, API handlers | packages only |
| Packages | `packages/*` | code the server and mobile apps will reuse | other packages |

Rules (enforced by `apps/web/eslint.config.js`):

- A feature never imports another feature. Shared things move to `src/shared` or a package.
- Nothing imports from `src/app`.
- Nothing imports from `src/mocks` except `src/shared/api/client.ts`.
- `src/mocks` has no React, no client state and no UI. Treat it as server code.

## 2. Folders

```
packages/
  money        decimal-string money maths, Indian formatting, amount in words
  gst          GSTIN check, state codes, IGST vs CGST+SGST
  domain       entity and API types, and the pure rules both sides must agree on
               (invoice totals, voucher effects)
  ui-tokens    colours and font from the .pen design system

apps/web/src
  app/         router.tsx, AppLayout.tsx, Sidebar.tsx, providers.tsx
  features/
    auth/ firm-select/ dashboard/
    vouchers/      cash and bank: list, form, quick entry (one implementation, `book` prop)
    invoice/       sales and purchase: form, register, e-way bill, print (one implementation, `kind` prop)
    reports/ analytics/
    setup/         masters and settings
  shared/
    api/           contract.ts (the API surface), client.ts, queryClient.ts, keys.ts, one hooks file per resource
    ui/            Button, Card, Dialog, Notice, EmptyState, PageHeader, Kbd ...
    forms/         DateField, AmountInput, text and select controls
    pickers/       AccountPicker, ProductPicker
    shortcuts/     useHotkeys
    session/       signed-in user, selected firm, working date (client state, persisted)
    nav/           sidebar and report/analytics/settings catalogues
    lib/           dates and formatting helpers
  mocks/
    db.ts          the database: one JSON document in localStorage, versioned, resettable
    seed/          sample firms and the Adton books
    ledger.ts      posting engine: documents → postings → balances
    handlers/      one file per API resource
    index.ts       `mockApi`, the implementation of the API contract
```

Inside a feature: `XxxPage.tsx` files are route components; `components/` holds their parts; pure helpers and
view-model code sit beside them in `.ts` files. A feature has no `data.ts` with sample rows: data comes from
the API hooks.

## 3. Data flow

```
component ── useAccounts() / useSaveVoucher() ──▶ shared/api hooks (TanStack Query)
                                                      │
                                                      ▼
                                               api: ApiClient        (shared/api/client.ts)
                                                      │  today: mockApi      later: HTTP client
                                                      ▼
                                      mocks/handlers ─▶ mocks/db (localStorage)
                                                   └─▶ mocks/ledger (postings, balances)
```

- **Server state** (anything the API owns: accounts, vouchers, invoices, reports, dashboard figures) lives in
  the TanStack Query cache. Components read it with hooks from `@/shared/api` and change it with mutation
  hooks. A mutation invalidates the queries it affects; nothing is copied into component or zustand state
  except the draft being edited.
- **Client state** (open dialogs, the draft in a form, list filters, the selected row, theme) lives in React
  state or a small zustand store inside the feature.
- **Every query key starts with the firm id.** Switching firm drops the previous firm's cache.
- **All API methods are async** and return plain JSON-serialisable values, money as decimal strings. That is
  what makes the mock replaceable.

### One set of books

The mock backend keeps real books per firm: accounts with opening balances, products, vouchers, invoices.
`mocks/ledger.ts` turns every posted document into ledger postings. **Every figure on every screen is derived
from those postings**: account balances, the dashboard tiles, ledgers, day/cash/bank book, trial balance,
Profit & Loss, Balance Sheet, outstanding, GST and TDS reports, stock. Saving a sales invoice therefore moves
the party's balance, the Sales tile, outstanding, the GST report and the product's stock, on every screen.

Seed rule: the opening balances are chosen so that, before anything is entered, the headline figures equal the
ones drawn in the design, and the trial balance adds up to zero.

The database is saved to `localStorage` after every change, so entries survive a reload.
**Settings → Registration → Reset demo data** restores the seed.

## 4. Conventions

- Money, quantities and rates are decimal **strings** end to end (`@fm/money`); never JS floats.
- Dates are ISO `yyyy-mm-dd` in state and in the API; `dd/mm/yyyy` only on screen.
- Master data and simple lists use `useSuspenseQuery` (the page renders with data present). Queries whose
  parameters change while the user types (report filters) use `useQuery` with `placeholderData: keepPreviousData`,
  so the screen never blanks or loses focus.
- Keyboard first: every shortcut printed on a screen works through `useHotkeys`; a page-level handler wins over
  the global one for the same key.
- Things that need a real server (e-mail, SMS, file import, bank feeds, e-invoice portal) are present as
  buttons that say so. They are never silent.
- TypeScript is strict (`noUncheckedIndexedAccess`, `verbatimModuleSyntax`).

## 5. Checks

```sh
corepack pnpm typecheck   # all packages
corepack pnpm lint        # ESLint, including the layer rules above
corepack pnpm test        # unit tests: money, gst, domain rules, mock ledger
corepack pnpm e2e         # browser walk-through of the demo flow (needs the dev server running)
corepack pnpm build
```

## 6. Moving to the real API

1. Generate or write an HTTP implementation of `ApiClient` (`shared/api/contract.ts`). Each method's comment
   names the REST route it stands for.
2. Point `shared/api/client.ts` at it.
3. Delete `src/mocks`, or keep it for tests and offline demos.

Features, hooks and query keys do not change.

## 7. Differences from chapter 12.3

| Chapter 12.3 | Here | Why |
|---|---|---|
| `features/cash`, `bank` | `features/vouchers` | Cash and bank entry are one implementation with a `book` prop. |
| `features/sales`, `purchase`, `ewaybill` | `features/invoice` | Same form for both; the e-way bill is its dialog. |
| `features/masters`, `settings` | `features/setup` | They share one hub screen (design 11). |
| `shared/grid` (AG Grid) | grids inside the features | The two entry grids are hand-built and small; no AG Grid yet. |
| `shared/forms` with react-hook-form + zod | plain controlled controls | Not needed for the current forms; revisit when `packages/schemas` exists. |
| `packages/domain-types`, `schemas`, `api-client` | `packages/domain`, `shared/api/contract.ts` | The API client is hand-written until there is an OpenAPI document to generate from. |
