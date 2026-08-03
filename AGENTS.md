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
- **Auth & Sync**: The app is **offline-first**. Login/Register authenticate against a small zero-dependency Node sync server (`server/`). All writes go to the local DB first and are flagged `dirty`; a sync engine pushes local changes and pulls remote changes (last-write-wins by `updated_at`) whenever the server is reachable. On the web build, the sync server also serves the exported static bundle same-origin (single port).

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
| Start sync server | `npm run server` (node `server/server.js`, port 4000, serves `dist/` + `/api`) |
| Preview (build + serve) | `npm run preview` |
| Reset project template | `npm run reset-project` |

There are **no test scripts** configured. Do not assume a test framework exists.

## Project Structure

```
app/
  _layout.js            # expo-router root layout (minimal, headerShown: false)
  index.js              # Entry: initDB + biometric gate + auth gate + manual screen switching
src/
  database.js           # Native SQLite implementation
  database.web.js       # Web AsyncStorage implementation (same API)
  config.js             # API base URL (web = same-origin, native = DEV_HOST:4000)
  api.js                # fetch wrapper for the sync server (`/api/...`)
  auth.js               # Session persistence (AsyncStorage `@session`)
  sync.js               # Offline sync engine (push dirty, pull since last_synced_at)
  util.js               # uuid() helper
  screens/
    LoginScreen.js      # Sign-in form (+ "continue offline")
    RegisterScreen.js   # Account creation form
    DashboardScreen.js  # Daily budget ring, category bento grid, recent activity
    TransactionsScreen.js # Transaction list, working search/filter, add/edit/delete
    ReportScreen.js     # 6-month income-vs-spending chart, derived summary cards
    ProfileScreen.js    # Savings goal (editable), weekly bars, sync card, sign out
  categories.js         # Category -> MaterialIcons icon mapping
  components/
    AddTransactionModal.js # Shared add/edit/delete transaction modal (income vs expense)
components/             # Mostly leftover Expo template components (hello-wave, themed-*, etc.)
constants/theme.ts      # Default Expo template colors/fonts (largely unused)
hooks/                  # use-color-scheme, use-theme-color (template leftovers)
scripts/reset-project.js
tw.js                   # twrnc instance with custom Material-3 theme
server/
  server.js             # Zero-dependency Node server (register/login/sync API + static `dist/`)
  store.js              # JSON file persistence helpers
  data/                 # Runtime data (users.json, tokens.json, per-user stores) — gitignored
```

## Key Conventions

- **Styling**: Use the shared `tw` instance from `../../tw` (top-level `tw.js`) — e.g. `tw\`flex-1 bg-surface\``, `tw.color('primary')`. Reuse the Material-3 tokens defined in `tw.js` (`surface`, `primary`, `on-surface-variant`, `surface-container-lowest`, etc.). Do not hardcode hex colors.
- **Data access**: Import `getTransactions`, `addTransaction`, `updateTransaction`, `deleteTransaction`, `getSetting`, `setSetting`, `initDB` from `../database`. The web/native split is handled by file suffix (`database.web.js` vs `database.js`), so screens only import from `../database`.
- **Transactions**: Every transaction has `type` (`'income'` | `'expense'`) plus `title`, `category`, `amount`, `date`. Amounts are always stored **positive**; render income as `+$X.XX` (primary color) and expenses as `-$X.XX`.
- **Categories**: Reuse `CATEGORIES` and `categoryIcon(name)` from `../categories` for icons; never hardcode icon names in screens.
- **Add/edit/delete UX**: Use the shared `AddTransactionModal` (from `../components/AddTransactionModal`) for creating/editing/deleting transactions. It accepts `visible`, `transaction` (null = add), `initialType`, `onClose`, `onSaved`. Tap a list row to edit.
- **Screen pattern**: Each screen receives `setCurrentScreen` via props for bottom-nav switching. Bottom nav is duplicated inline in every screen (a `TouchableOpacity` per tab). Keep the 4 tabs: Dashboard, Transactions, Budget, Profile.
- **Refresh**: Screens load data in `useEffect` and also expose pull-to-refresh (`RefreshControl`); reload via the modal's `onSaved` callback after mutations.
- **Icons**: Use `MaterialIcons` from `@expo/vector-icons`.
- **Currency**: Amounts are displayed as `-$X.XX` using `amount.toFixed(2)`. Store amounts as `REAL` (numbers) in SQLite.
- **File extension**: New source files are `.js` (matching existing screens); TS config exists but is not enforced.

## Database Schema

`transactions` table (native, created in `initDB`):

```sql
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT,                          -- stable id across devices (sync key)
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  amount REAL NOT NULL,
  type TEXT NOT NULL DEFAULT 'expense',  -- 'income' | 'expense'
  date TEXT NOT NULL,                 -- ISO string from new Date().toISOString()
  updated_at TEXT,                    -- ISO timestamp, used for last-write-wins sync
  dirty INTEGER NOT NULL DEFAULT 1,   -- 1 = unsynced local change
  deleted INTEGER NOT NULL DEFAULT 0  -- 1 = soft-deleted (tombstone until synced)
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

`initDB` runs a migration that adds missing columns (`type`, `uuid`, `updated_at`, `dirty`, `deleted`) to pre-existing tables via `PRAGMA table_info` + `ALTER TABLE`; legacy rows get `uuid = 'legacy-' || id` and `dirty = 1`. Settings keys currently in use: `daily_budget` (dashboard ring, default 100), `savings_goal` (profile, default 4500). `sync_meta` stores `last_synced_at`.

The web fallback stores the same shape as a JSON array under the AsyncStorage key `@transactions`, a map under `@settings`, and `@sync_meta`; `initDB` normalizes legacy rows.

## Sync Model

- **Offline-first**: every local write is committed to the local store immediately with `updated_at` set and `dirty = 1`. Deletes are soft (tombstone) so they can replicate.
- **`syncNow()`** (`src/sync.js`) pushes dirty transactions/settings to `POST /api/sync`, applies returned changes (`dirty = 0`), purges synced tombstones, and records `last_synced_at`. It returns `{ status: 'synced' | 'offline' }` and is safe to call when the server is unreachable.
- **Conflict resolution**: last-write-wins by `updated_at`. A local row that is `dirty` and newer than the remote copy wins and will be pushed on the next sync.
- **Auth**: session `{ token, user }` persisted under AsyncStorage `@session`; API calls send `Authorization: Bearer <token>`. `app/index.js` shows Login/Register when no session exists; "Continue offline" lets users work locally without an account.
- **Server** (`server/server.js`): zero-dependency Node server. Per-user JSON stores under `server/data/`, `scrypt` password hashing, bearer tokens persisted to `tokens.json`, serves the static web export from `dist/` when present.

## Known Gotchas

- The daily budget (`daily_budget` setting) has no dedicated settings UI yet — it defaults to 100 and is only changeable in the DB directly. The savings goal is editable in Profile.
- `app/index.js` gates the whole app behind `expo-local-authentication`; on web (no hardware) it auto-unlocks.
- Screens cache data in state and only reload on mount / pull-to-refresh / modal `onSaved`; switching tabs does not auto-refresh other tabs.
- Template leftovers (`components/hello-wave.tsx`, `themed-*`, `hooks/use-theme-color.ts`, `constants/theme.ts`) are unused; `README.md` still describes the default Expo starter.
- There is no navigation between `expo-router` routes — everything lives in `app/index.js` behind a single `Stack`.
- Profile and Report screens use mock profile data (name, avatar, member badges); only financial figures are derived from real transactions.
- The sync server uses last-write-wins only — no field-level merge or conflict UI. Server data under `server/data/` is gitignored and not included in builds.
