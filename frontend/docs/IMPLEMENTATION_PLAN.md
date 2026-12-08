# Implementation Plan — Ledger Frontend

## Phase 1: Baseline & Documentation
- Record Git commit SHA, status, and SHA-256 hashes of all original tracked files.
- Audit all backend routes, controllers, middleware, models, and utilities.
- Author `BACKEND_CONTRACT.md`, `BACKEND_LIMITATIONS.md`, `DESIGN_SYSTEM.md`, and `IMPLEMENTATION_PLAN.md`.

## Phase 2: Independent Frontend Scaffold
- Initialize `frontend/` with Next.js 15 App Router + React 19 + TypeScript (strict), TanStack Query, React Hook Form, Zod, Lucide icons, and `@fontsource-variable/inter`.
- Configure Next.js same-origin rewrites (`/api/:path*` -> backend, `/healthz` -> backend `/`, with `skipTrailingSlashRedirect: true`) and `scripts/run-stack.mjs` for single-terminal startup of backend + frontend.
- Add `.env.example`, `.gitignore`, `nginx.conf.example` (production same-origin reverse proxy), and `README.md`.

## Phase 3: Design System & Core UI Primitives
- Implement `src/styles/tokens.css`, `global.css`, and utility classes.
- Build custom accessible primitives in `src/components/ui/`: `Button`, `Input`, `Select`, `StatusBadge`, `Dialog` (focus-trapped, Escape-dismissible), `Banner`, `Table`, `Pagination`, `CopyButton`, `EmptyState`, and `Skeleton`.
- Build financial formatting helpers (`formatCurrency`, `formatDateTime`, `maskId`) and `MoneyAmount` component.

## Phase 4: Auth & Protected App Shell
- Implement `api/client.ts` with typed `ApiError`, configurable timeout, `credentials: "include"`, and unauthorized callback.
- Implement `SessionProvider` validating sessions via `GET /api/accounts/?page=1&limit=1` on reload, storing only presentation identity in `sessionStorage`, and cleanly handling `401` and logout.
- Build `/login` and `/register` split-layout pages (focused form left, contained canvas right).
- Build `AppShell` with slim left navigation rail (`72px`), sticky top bar (`68px`, API reachability pill + single user menu + sign out), mobile drawer (`44px` touch targets), and App Router code splitting.

## Phase 5: Core Financial Workflows
- **Overview (`/`):** Prominent currency-grouped balance summary (explicit partial/unavailable states if any balance call fails), quick actions (`Transfer funds`, `Create account`), accounts table, and recent transactions summary from `GET /api/transactions/`.
- **Accounts (`/accounts`, `/accounts/:accountId`):** Paginated accounts table with local + server status filtering, account creation modal (no invented fields), and account detail view with balance refresh, copyable ID, and direct transfer link.
- **Transactions (`/transactions`, `/transactions/:transactionId`):** Paginated history backed by `GET /api/transactions/` with `accountId`, `status`, and conditional `type` (`DEBIT`/`CREDIT`) filters, plus ledger entry inspection (`GET /api/transactions/:transactionId`). Also supports session-issued receipts.
- **Transfer Funds (`/transfers`):** 3-stage flow (Enter -> Review -> Processing/Receipt) with `crypto.randomUUID()` idempotency keys preserved across deliberate same-key retries, 35s configurable timeout, unconfirmed-outcome state, and clear distinction between server message and `transaction.status`.
- **System Initial Funds (`/system/funding`):** Explicitly gated by `NEXT_PUBLIC_ENABLE_SYSTEM_FUNDING=true`; handles `403` cleanly without pretending client flags authorize anything.

## Phase 6: Verification & Visual QA
- Write Vitest + Testing Library tests covering currency formatting, Zod schemas, idempotency retry preservation, transfer 3-stage flow, and auth/401 handling.
- Write Playwright end-to-end tests + capture desktop (`1440x900`) and mobile (`390x844`) screenshots across major pages, inspect screenshots visually, and fix any layout/contrast/overflow defects.
- Run `npm run build`, `tsc --noEmit`, `vitest`, and `playwright`, then verify every original backend file's SHA-256 hash matches the baseline and write `VERIFICATION_REPORT.md`.
