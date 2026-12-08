# Backend Limitations & Security Observations

This document captures gaps, edge cases, and architectural limitations discovered while auditing the read-only backend repository. Per project rules, **zero backend files were modified**.

## 1. Missing Product & API Capabilities

| Capability | Status in Backend | Frontend Handling |
|---|---|---|
| Current user / profile endpoint (`GET /api/auth/me`) | Not implemented | Session validity on page reload is checked via `GET /api/accounts/?page=1&limit=1`. User name/email from login/register is stored in `sessionStorage` for display only and cleared on `401` or logout. |
| System-user role discovery | `systemUser` is `select: false` and omitted from auth payloads | System funding route is gated behind an explicit configuration flag (`NEXT_PUBLIC_ENABLE_SYSTEM_FUNDING=true`) and never guessed from email or JWT claims. The backend enforces authorization (`403`). |
| Recipient account lookup / directory | Not implemented (`GET /api/accounts/balance/:id` checks ownership) | Transfer flow accepts a raw recipient ObjectId, validates 24-hex format locally, and explicitly notes that recipient ownership and status are verified server-side on submission. |
| Account lifecycle management | Not implemented (no freeze, close, rename, delete, or single-account `GET /api/accounts/:id`) | UI displays read-only status (`ACTIVE`, `FROZEN`, `CLOSED`) and derives single-account detail from the paginated account list + balance endpoint. |
| Password recovery / email verification / OAuth | Not implemented | Not shown in auth screens. |
| Transaction reversal / cancellation | Not implemented | Not shown in transaction details. |
| Combined balance / batch balance endpoint | Not implemented | Frontend queries `GET /api/accounts/balance/:accountId` with concurrency limits, groups totals strictly by currency, and flags partial results if any request fails. |

## 2. Transaction & Financial Data Observations

1. **Floating-point monetary amounts:** `transaction.model.js` and `ledger.model.js` store `amount` as a JavaScript `Number` rather than integer minor units (`paise`) or MongoDB `Decimal128`. The frontend limits transfer inputs to two decimal places and warns against relying on unverified precision beyond standard 2-decimal currency amounts.
2. **Idempotent `PENDING` replay omits transaction body:** `respondForExistingTransaction` returns `200 { message: "Transaction is still processing" }` without a `transaction` object. The frontend handles this as an explicit in-progress / unconfirmed outcome rather than assuming completion or throwing a schema error.
3. **`COMPLETED` vs `PENDING` response resilience:** While this local checkout updates `completedTransaction` using `{ session, new: true }`, the frontend API layer explicitly distinguishes the server's `message` from `transaction.status` so any `PENDING` or mismatched document status is surfaced transparently rather than silently rewritten.
4. **Type filter constraint on `GET /api/transactions/`:** Passing `type=DEBIT` or `type=CREDIT` without `accountId` returns `400`. The frontend enforces that `type` filtering is only enabled when a specific `accountId` filter is selected.
5. **Health check scope:** `GET /` only confirms Express HTTP reachability (`{ status: "ok" }`); it does **not** verify MongoDB connectivity or Replica Set transaction readiness. The UI labels this indicator as **API reachable** rather than claiming full database or settlement health.

## 3. Security & Concurrency Observations (Read-Only Audit)

1. **MongoDB Replica Set dependency:** `executeLedgerTransfer` uses `mongoose.startSession()` + `session.startTransaction()`. Running against a standalone MongoDB instance causes `500` errors on transfer.
2. **No rate limiting or brute-force protection:** Auth and transaction endpoints lack rate limiting middleware.
3. **Cookie attributes in production vs HTTP dev:** `getCookieOptions()` sets `sameSite: "strict"` and `secure: process.env.NODE_ENV === "production"`. Local development requires same-origin proxying (`http://localhost:5173/api` -> `http://localhost:3000/api`) so cookies remain same-origin and are not blocked.
4. **System-user account selection:** `createInitialFundsTransaction` uses `accountModel.findOne({ user: req.user._id })`, which selects an arbitrary account if the system user owns multiple accounts.
5. **No CSRF token on cookie-authenticated mutations:** Relies on `SameSite=Strict` cookies; production deployments must serve frontend and backend on the same origin.
6. **Production readiness disclaimer:** Because the backend lacks rate limiting, atomic integer minor-unit arithmetic, and independent security sign-off, this application is documented for demonstration/development use unless the backend undergoes an independent production security review.
