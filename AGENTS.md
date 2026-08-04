# AGENTS.md

Guidance for AI coding agents working on this repository.

## Project Overview

FundTracker (in-app branding: "Naturalist Finance") is a cross-platform budget / personal finance app built with Expo (React Native). It tracks income and expense transactions, shows a daily budget ring, a monthly spending report, and a profile with savings goals.

Targets iOS, Android, and web (via `react-native-web`).

## Tech Stack

- **Framework**: Expo SDK ~54, React Native 0.81, React 19
- **Language**: TypeScript config present, but nearly all source files are plain `.js`
- **Navigation**: `expo-router` is installed, but the app currently uses **manual state-based screen switching** (`currentScreen` state in `app/index.js`) instead of router routes
- **Styling**: `twrnc` (Tailwind for React Native) with a custom Material-3 palette in `tw.js`
- **Database**:
  - Native (iOS/Android): `expo-sqlite` via `src/database.js`
  - Web: `@react-native-async-storage/async-storage` via `src/database.web.js` (Metro picks the platform file automatically)
- **Other key deps**: `@expo/vector-icons` (MaterialIcons), `react-native-svg` (ring/charts), `expo-local-authentication` (biometric lock), `expo-haptics`, `expo-image`
- **Auth & Sync**: The app is **offline-first**. Login/Register authenticate against the deployed Fastify API (`https://app-finflow.wpblockwriter.com/api/v1`, source in `api/`). All writes go to the local DB first and are flagged `dirty`; `syncNow()` (`src/sync.js`) pushes dirty rows and pulls server rows over REST (last-write-wins by `updated_at`), and screens reload automatically when a sync completes via an event bus.

## Commands

| Task | Command |
| --- | --- |
| Install deps | `npm install` |
| Start dev server | `npm start` (or `npx expo start`) |
| Run on Android | `npm run android` |
| Run on iOS | `npm run ios` |
| Run on web (dev) | `npm run web` |
| Lint | `npm run lint` (expo lint) |
| Build web export | `npm run build:web` (writes to `dist/`) |
| Legacy static server | `npm run server` (node `_legacy/server/server.js`, port 4000 — no longer used by the app; see `api/`) |
| Preview (build + serve) | `npm run preview` |
| Reset project template | `npm run reset-project` |
| API dev / build / test | `cd api && npm run dev` / `npm run build` / `npm run test` |

There are **no test scripts** configured for the Expo app. Do not assume a test framework exists for the app; the Fastify API in `api/` uses Vitest (`api/test/`).

## Project Structure

```
app/
  _layout.js            # expo-router root layout (minimal, headerShown: false)
  index.js              # Entry: initDB + biometric gate + auth gate + manual screen switching
src/
  database.js           # Native SQLite implementation
  database.web.js       # Web AsyncStorage implementation (same API)
  config.js             # API base URL (remote Fastify `https://app-finflow.wpblockwriter.com`)
  api.js                # fetch wrapper for the API (`/api/v1/...`), Bearer auth + 401 auto-refresh
  auth.js               # Session persistence (AsyncStorage `@session`) + refreshSession()
  sync.js               # Offline REST sync engine (push dirty, pull server, event bus)
  util.js               # uuid() helper
  screens/
    LoginScreen.js      # Sign-in form (+ "continue offline")
    RegisterScreen.js   # Account creation form
    DashboardScreen.js  # Monthly budget ring, category bento grid, recent activity
    TransactionsScreen.js # Transaction list, working search/filter, add/edit/delete
    ReportScreen.js     # 6-month income-vs-spending chart, derived summary cards
    ProfileScreen.js    # Savings goal (editable), weekly bars, sync card, sign out
  categories.js         # Server category names -> MaterialIcons icon/color mapping
  components/
    AddTransactionModal.js # Shared add/edit/delete transaction modal (income vs expense)
components/             # Mostly leftover Expo template components (hello-wave, themed-*, etc.)
constants/theme.ts      # Default Expo template colors/fonts (largely unused)
hooks/                  # use-color-scheme, use-theme-color (template leftovers)
scripts/reset-project.js
tw.js                   # twrnc instance with custom Material-3 theme
api/                    # Fastify REST API (deployed at app-finflow.wpblockwriter.com)
  src/routes/           # /api/v1 routes: auth, transactions, categories, budgets, summary, admin
  src/services/         # Prisma-backed business logic
  src/plugins/          # jwt auth, config
  src/utils/            # errors, validate (zod), serialize (BigInt -> number), mappers
  test/                 # Vitest tests (helpers.ts + per-route suites)
_legacy/
  server/
    server.js             # LEGACY zero-dependency Node server (old sync API + static `dist/`); no longer used by the app
    store.js              # LEGACY JSON file persistence helpers
```

## Key Conventions

- **Styling**: Use the shared `tw` instance from `../../tw` (top-level `tw.js`) — e.g. `tw\`flex-1 bg-surface\``, `tw.color('primary')`. Reuse the Material-3 tokens defined in `tw.js` (`surface`, `primary`, `on-surface-variant`, `surface-container-lowest`, etc.). Do not hardcode hex colors.
- **Data access**: Import `getTransactions`, `addTransaction`, `updateTransaction`, `deleteTransaction`, `getSetting`, `setSetting`, `getCategories`, `getCategoriesByType`, `initDB` from `../database`. The web/native split is handled by file suffix (`database.web.js` vs `database.js`), so screens only import from `../database`.
- **Transactions**: Every transaction has `type` (`'income'` | `'expense'`) plus `title`, `category`, `amount`, `date`. Amounts are always stored **positive**; render income as `+$X.XX` (primary color) and expenses as `-$X.XX`.
- **Categories**: Categories are synced from the server and cached in a local `categories` table. Reuse `CATEGORIES`, `categoryIcon(name)`, `categoryColor(name)` from `../categories`; never hardcode icon names in screens.
- **Add/edit/delete UX**: Use the shared `AddTransactionModal` (from `../components/AddTransactionModal`) for creating/editing/deleting transactions. It accepts `visible`, `transaction` (null = add), `initialType`, `onClose`, `onSaved`. Tap a list row to edit.
- **Screen pattern**: Each screen receives `setCurrentScreen` via props for bottom-nav switching. Bottom nav is duplicated inline in every screen (a `TouchableOpacity` per tab). Keep the 4 tabs: Dashboard, Transactions, Budget, Profile.
- **Refresh**: Screens load data in `useEffect`, call `syncNow()` on mount, and subscribe to `onSyncComplete(loadData)` from `../sync` so they reload whenever any sync finishes (mount, pull-to-refresh, modal `onSaved`, Sync button). Always return the unsubscribe function as the effect cleanup.
- **Icons**: Use `MaterialIcons` from `@expo/vector-icons`.
- **Currency**: Amounts are displayed as `-$X.XX` using `amount.toFixed(2)`. Store amounts as `REAL` (numbers) in SQLite.
- **File extension**: New source files are `.js` (matching existing screens); TS config exists but is not enforced.

## Database Schema

`transactions` table (native, created in `initDB`):

```sql
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT,                          -- stable id across devices (sync key)
  server_id TEXT,                     -- server transaction id (mirror of server uuid)
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  amount REAL NOT NULL,
  type TEXT NOT NULL DEFAULT 'expense',  -- 'income' | 'expense'
  date TEXT NOT NULL,                 -- ISO string from new Date().toISOString()
  updated_at TEXT,                    -- ISO timestamp, used for last-write-wins sync
  dirty INTEGER NOT NULL DEFAULT 1,   -- 1 = unsynced local change
  deleted INTEGER NOT NULL DEFAULT 0  -- 1 = soft-deleted (tombstone until synced)
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,                -- local uuid (or server id for pulled rows)
  server_id TEXT,                     -- server category id when synced
  name TEXT NOT NULL,
  icon TEXT,
  color TEXT,
  type TEXT NOT NULL,                 -- 'INCOME' | 'EXPENSE'
  updated_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS sync_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

`initDB` runs a migration that adds missing columns (`type`, `uuid`, `server_id`, `updated_at`, `dirty`, `deleted`) to pre-existing tables via `PRAGMA table_info` + `ALTER TABLE`; legacy rows get `uuid = 'legacy-' || id` and `dirty = 1`. Settings keys currently in use: `daily_budget` (dashboard ring, default 100; mapped to the API's monthly budget for the current month), `savings_goal` (profile, default 4500; local-only). `sync_meta` stores `last_synced_at`.

The web fallback stores the same shape as a JSON array under the AsyncStorage key `@transactions`, a map under `@settings`, and `@sync_meta`; `initDB` normalizes legacy rows.

## Sync Model

- **Offline-first**: every local write is committed to the local store immediately with `updated_at` set and `dirty = 1`. Deletes are soft (tombstone) so they can replicate.
- **`syncNow()`** (`src/sync.js`) runs one pipeline: pull categories → push dirty categories → push dirty transactions → push budget setting → pull transactions (paginated) → pull budget status → record `last_synced_at`. It returns `{ status: 'synced' | 'offline', ... }`, is safe to call when the server is unreachable, and concurrent calls share a single in-flight run.
- **Idempotency**: transaction creates send the local `uuid` as the `x-client-uuid` header; the server reuses it as the transaction id so a push whose response is lost never duplicates on retry.
- **Conflict resolution**: local dirty rows are pushed first and always win (last-write-wins by `updated_at` on the server). After pushing, the server is the source for the pull; `reconcileServerDeletes` removes local rows that are neither dirty nor present on the server.
- **Event bus**: `onSyncComplete(cb)` (`src/sync.js`) registers a callback fired after every `syncNow()` finishes (success or failure). Screens use it to reload from the local DB, which is how server data reaches the UI.
- **Auth**: session `{ user, accessToken, refreshToken }` persisted under AsyncStorage `@session`; API calls send `Authorization: Bearer <accessToken>` and `src/api.js` transparently refreshes once on 401 via `refreshSession()`. `app/index.js` shows Login/Register when no usable session exists; "Continue offline" lets users work locally without an account.

## Known Gotchas

- The daily budget (`daily_budget` setting) has no dedicated settings UI yet — it defaults to 100 and is only changeable in the DB directly. The savings goal is editable in Profile.
- `app/index.js` gates the whole app behind `expo-local-authentication`; on web (no hardware) it auto-unlocks.
- Screens cache data in state and only reload on mount / pull-to-refresh / modal `onSaved` / sync-complete events; switching tabs does not auto-refresh other tabs.
- Template leftovers (`components/hello-wave.tsx`, `themed-*`, `hooks/use-theme-color.ts`, `constants/theme.ts`) are unused; `README.md` still describes the default Expo starter.
- There is no navigation between `expo-router` routes — everything lives in `app/index.js` behind a single `Stack`.
- Profile shows the logged-in user's name/email from the session, but the avatar and member badges are still mock; Report uses mock profile data. Only financial figures are derived from real transactions.
- The API sync uses last-write-wins only — no field-level merge or conflict UI. Server data under `server/data/` (legacy) is gitignored and not included in builds.
