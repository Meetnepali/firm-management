# 12 · Clients — Web, Android, iOS

## 12.1 Strategy: share logic, adapt UX

| Concern | Web (React + Vite) | Mobile (React Native + Expo) |
|---|---|---|
| Primary users | Accountants and data entry (keyboard, large grids) | Owners, sales and dispatch (glance, approve, quick entries, camera) |
| Screens at launch | All designed screens 01–11 | Login, Firm selection, Dashboard, Cash and Bank quick entry, Sales (simplified), Ledger, Outstanding, Stock, Reports viewer, E‑Way Bill view, Bill photo → draft |
| Layout | Sidebar + dense tables (as designed) | Tab bar (Home · Entries · Reports · Parties · More), cards, bottom sheets |
| Input | F‑key shortcuts, Tab/Enter grid navigation | Touch, numeric keypads, voice notes (later), camera |
| Offline | Online‑first (tolerates short drops with a retry queue) | **Offline drafts** + cached masters + recent reports |
| Distribution | Static assets on S3 + CloudFront | Play Store / App Store via EAS. OTA JS updates via EAS Update. |

## 12.2 Shared packages (from ch. 04)

`domain-types`, `schemas` (zod), `money`, `gst`, `api-client`, `semantic` (query param types), `i18n`, `ui-tokens`.

**Design tokens.** The colours, spacing and type from the `.pen` design system export to `packages/ui-tokens`. Tailwind (web) and a NativeWind/StyleSheet theme (mobile) consume them, so both platforms stay visually consistent.

## 12.3 Web app architecture

```
apps/web/src
  app/            router (TanStack Router), layouts (Sidebar from "ERP Sidebar" component), guards
  features/
    auth/ firm-select/ dashboard/
    cash/ bank/ sales/ purchase/ ewaybill/
    reports/ analytics/ masters/ settings/
  shared/
    grid/         keyboard-grid (virtualised, Excel-like), cell editors (account picker, amount, date)
    shortcuts/    global hotkey registry (F2 save, F3 add, F11 print, F12 search, Ctrl+Del, Shift+L…)
    forms/        react-hook-form + zod resolvers
    api/          generated client + TanStack Query hooks, optimistic updates
```
- **State:** server state in TanStack Query (cache keyed by `firmId`). Minimal client state in Zustand (open dialogs, grid row states).
- **Firm switch** clears the query cache for the previous firm, and every request then carries the new `firmId`.
- **Performance:** route‑level code splitting; virtualised lists for 10k+ rows; web workers for big Excel imports before upload.
- **Printing:** server PDF by default. Browser print CSS for quick prints.
- **Accessibility:** focus order matches the legacy Tab sequence; ARIA grid roles.

## 12.4 Mobile app architecture

```
apps/mobile/src
  navigation/     expo-router (stack + tabs)
  features/       same feature folders, mobile-specific UI
  db/             WatermelonDB/SQLite: accounts, products, recent vouchers, drafts, sync_meta
  sync/           pull (delta) / push (drafts) engine, background fetch, conflict UI
  native/         camera (bill photo), share sheet, biometrics, push (expo-notifications)
```
- **Offline model:** the user can create a cash or bank entry with no network. It is saved locally as a draft with a UUIDv7 and `clientRef`. When the network returns, `sync/push` sends it, and the server posts it and returns the voucher number. If posting fails (period locked, unbalanced), the draft stays in an "Needs attention" inbox.
- **Data budget:** sync only the active firm(s), the current FY's masters, and the last 90 days of vouchers. Reports are fetched on demand and cached.
- **Security:** tokens in SecureStore; optional app lock (biometric/PIN); jailbreak/root detection warning; screenshots allowed (business users share them), configurable per org.
- **Push notifications:** payment received, approval needed, backup failed, subscription expiring.
- **Tablets:** hardware keyboard shortcuts reuse `packages/shortcuts`.

## 12.5 Platform‑specific considerations

| Topic | Android | iOS |
|---|---|---|
| Sign‑in | Google + OTP | **Sign in with Apple required** if Google is offered (App Store rule 4.8) |
| Background sync | WorkManager via expo-background-fetch | BGTaskScheduler (limited; rely on foreground sync) |
| File sharing | Intents (WhatsApp share of PDF) | UIActivityViewController |
| Payments for subscription | Billing in‑app vs external link rules (B2B exemption usually applies) | App Store rules; B2B apps can use external billing where permitted |
| Min OS | Android 8+ (API 26) | iOS 15+ |

## 12.6 Future clients
- **Desktop wrapper** (Tauri) for users who want a "software" feel and local printers. It reuses the web app.
- **WhatsApp bot** (Phase 3) for owners: "today's sales?" or "send ledger of Aarohi Logistics". It is built on the same API and AI tool layer.
