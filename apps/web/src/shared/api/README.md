# shared/api

Typed TanStack Query hooks over the API contract. Screens import from `@/shared/api` only; types come from `@fm/domain`.

```
component ─ useAccounts() / useSaveVoucher() ─▶ hooks (this folder) ─▶ api: ApiClient (client.ts) ─▶ mockApi (src/mocks) today, HTTP later
```

| File | Holds |
|---|---|
| `contract.ts` | `ApiClient` (every method names its REST route), `ApiError` |
| `client.ts` | `api`: the only file that imports `@/mocks` |
| `queryClient.ts` | the one `QueryClient` (staleTime ∞, no retry, no refetch on focus) |
| `keys.ts` | key factory; firm-scoped keys start with `["firm", firmId, …]` |
| `invalidate.ts` | `invalidateFirm`, `dropFirmCache`, `dropOtherFirmsCache`, `resetDemoData` |
| `<resource>.ts` | query options (`xxxQuery`), mutation options (`xxxMutation`) and the hooks |

## Conventions

- **Firm**: hooks read the firm from the session (`useFirmId()`); nothing takes a firm id.
- **Suspense hooks** (master data, plain lists) return the data itself and suspend on first load: `AppLayout` has the `<Suspense>` boundary. `/login` and `/firms` are outside it, so wrap what uses `useFirms()` there.
- **Report hooks** return the `useQuery` result: `data` is `undefined` on the very first load, and while parameters change the previous result stays (`isPlaceholderData`).
- **Mutations** return the `useMutation` result. `await mutateAsync(...)` resolves after the affected queries have refetched, so the screen is already up to date. Saving a voucher, invoice, account or product invalidates the whole firm scope and the firm list.
- **Errors**: a rejected call throws `ApiError` (`code`, `message`, `fields`). `isApiError(e)` narrows it. Codes: `VALIDATION`, `NOT_FOUND`, `CONFLICT`, `DUPLICATE_NUMBER`.
- Slow the mock down to see loading states: `VITE_MOCK_LATENCY_MS=400 corepack pnpm dev`.

## Query hooks

| Hook | Returns | Parameters |
|---|---|---|
| `useFirms()` | `Firm[]` with live `netBalance` (suspense) | – |
| `useFirm(firmId?)` | `Firm \| undefined`: the firm in use (suspense) | optional firm id |
| `useAccounts()` | `Account[]`, live `balance` (Dr positive), party profile, chart order (suspense) | – |
| `useAccount(id)` | `Account \| undefined` (suspense) | account id or null |
| `useAccountBalance(id)` | `Money`, `"0.00"` when unknown (suspense) | account id or null |
| `useProducts()` | `Product[]` with live `stockQ1`, `stockQ2`, `costRate`, `stockValue` (suspense) | – |
| `useProduct(id)` | `Product \| undefined` (suspense) | product id or null |
| `useLookups()` | `Lookups`: `firmStateCode`, `books`, `paymentModes`, `defaultPaymentMode`, `units`, `invoiceTypes`, `chargeAccounts`, `ledgerAccounts`, `invoiceSeries`, `transporters`, `eway`, `productGroups`, `productFamilies` (suspense) | – |
| `useBookConfig(book)` | `BookConfig`: `series`, `bookAccountId`, `hasPaymentDetails` (suspense) | `"cash" \| "bank"` |
| `useSeries()` | `SeriesNumbers`: next number of every voucher and invoice series (suspense) | – |
| `useNextVoucherNumber(book)` | `number` (suspense) | `"cash" \| "bank"` |
| `useNextInvoiceNumber(kind, prefix)` | `number` (suspense) | kind, series prefix |
| `useVouchers(book?)` | `Voucher[]`, cancelled included, entry order (suspense) | optional book |
| `useVoucher(book, id)` | `Voucher \| undefined` with revisions (suspense) | book, id or null |
| `useInvoices(kind?)` | `Invoice[]`, cancelled included (suspense) | optional kind |
| `useInvoice(kind, id)` | `Invoice \| undefined` with `draft` and `totals` (suspense) | kind, id or null |
| `useDashboard()` | `Dashboard`: `kpis`, `books`, `licence` (suspense) | – |
| `useLicence()` | `Licence` (suspense) | – |
| `useStockFacts()` | `StockFacts`: period, groups, families, products with cost lines, movement, rate history, party volumes (suspense) | – |
| `useSavedViews<T>()` | `SavedView<T>[]` (suspense) | – |
| `useLedger(query)` | query result of `Ledger` (opening, rows, totals, closing) | `{ accountId, from, to }` or `null` |
| `useProfitAndLoss(query)` | query result of `ProfitAndLoss` (`left`, `right`, `netProfit`) | `{ from, to }` |
| `useBalanceSheet(query)` | query result of `BalanceSheet` (`left`, `right`) | `{ asOn }` |
| `useOutstanding(query)` | query result of `Outstanding` (rows with buckets and open bills, totals) | `{ asOn, side? }` |
| `useTrialBalance(query?)` | query result of `TrialBalance` | `{ asOn? }` |

## Mutation hooks

| Hook | `mutate` / `mutateAsync` argument | Resolves to |
|---|---|---|
| `useLogin()` | `{ email, password }` | `SessionUser` |
| `useLogout()` | – | – |
| `useCreateFirm()` | `{ name, gstin, fyLabel }` | `Firm` |
| `useCreateAccount()` | `AccountInput` | `Account` |
| `useUpdateAccount()` | `{ id, patch }` | `Account` |
| `useCreateProduct()` | `ProductInput` | `Product` |
| `useUpdateProduct()` | `{ id, patch }` | `Product` |
| `useSaveVoucher()` | `{ id?, draft }` | `Voucher` |
| `useSaveVouchers()` | `Array<{ id?, draft }>` (batch, numbered in order, all or nothing) | `Voucher[]` |
| `useCancelVoucher()` | voucher id | `Voucher` |
| `useDeleteVoucher()` | voucher id | – |
| `useSetVoucherAudited()` | `{ id, audited }` | `Voucher` |
| `useSaveInvoice()` | `{ id?, kind, draft }` (empty `draft.number` = assign the next) | `Invoice` |
| `useCancelInvoice()` | invoice id | `Invoice` |
| `useSaveView()` | `{ name, definition }` (same name overwrites) | `SavedView` |
| `useDeleteView()` | view id | – |
| `useResetDemoData()` | – | – |

## Helpers

| Export | Use |
|---|---|
| `resetDemoData()` | restore the sample data and refresh every query |
| `dropFirmCache(firmId)`, `dropOtherFirmsCache(keepFirmId)` | drop cached data on a firm switch (`app/providers.tsx` already does the second) |
| `invalidateFirm(firmId)` | mark everything of a firm out of date |
| `nextInvoiceNumber(series, kind, prefix)` | read one counter out of `SeriesNumbers` |
| `keys`, `queryClient`, `api` | for the rare imperative read (`queryClient.fetchQuery(accountsQuery(firmId))`); prefer the hooks |
