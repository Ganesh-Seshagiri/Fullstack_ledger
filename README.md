# Backend Ledger API

A Node.js, Express, and MongoDB backend service implementing a **double-entry banking ledger** with atomic multi-document ACID transfers, idempotency protection, derived account balances, and JWT authentication.

---

## Key Features

- **Double-Entry Bookkeeping & Immutable Ledger:** Account balances are never stored as a mutable field. Every transfer writes paired `DEBIT` and `CREDIT` records to an append-only `ledger` collection protected by Mongoose `immutable: true` fields and update/delete middleware guards.
- **Derived Account Balances:** Balances are computed dynamically (`totalCredit - totalDebit`) using a MongoDB aggregation pipeline (`$match`, `$group`, `$project`).
- **ACID Multi-Document Transfers:** Fund transfers run inside MongoDB sessions (`startSession` / `startTransaction` / `commitTransaction`) so transaction status updates, debit/credit ledger entries, and balance checks stay atomic and consistent.
- **Idempotency Keys:** Transfers require a unique `idempotencyKey` to prevent duplicate debits when clients retry requests.
- **JWT Auth & TTL Token Blacklisting:** Supports `HttpOnly` cookies and `Authorization: Bearer <token>` headers, `bcryptjs` password hashing, role-restricted system funding (`systemUser`), and automatic 3-day cleanup of logged-out tokens via a MongoDB TTL index.
- **Paginated Transaction History & Filtering:** Supports paginated queries for user accounts and transactions with filters for `accountId`, `status`, and `type` (`DEBIT` / `CREDIT`), plus single-transaction ledger inspection.
- **Email Notifications (Optional):** Sends registration and transaction confirmation emails via Nodemailer with Gmail OAuth2 when configured.

---

## Tech Stack

- **Runtime & Framework:** Node.js, Express 5
- **Database & ODM:** MongoDB (Replica Set), Mongoose 9
- **Authentication:** JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cookie-parser`
- **Email:** Nodemailer (Gmail OAuth2)

---

## Project Structure

```text
backend-ledger/
├── server.js                          # Env validation, DB connection, and HTTP server startup
├── .env.example                       # Sample environment variables
├── package.json
└── src/
    ├── app.js                         # Express app, routes, 404 & global error handlers
    ├── config/
    │   └── db.js                      # MongoDB connection helper
    ├── controllers/
    │   ├── auth.controller.js         # Register, login, logout (idempotent blacklist)
    │   ├── account.controller.js      # Create account, paginated list, balance lookup
    │   └── transaction.controller.js  # Transfers, system funding, history, details
    ├── middleware/
    │   └── auth.middleware.js         # JWT + blacklist verification (user & systemUser)
    ├── models/
    │   ├── user.model.js              # User schema + bcrypt pre-save hook
    │   ├── account.model.js           # Account schema + aggregation getBalance()
    │   ├── ledger.model.js            # Immutable DEBIT/CREDIT ledger schema + hooks
    │   ├── transaction.model.js       # Transfer state machine + unique idempotencyKey
    │   └── blackList.model.js         # TTL-indexed JWT blacklist
    ├── routes/
    │   ├── auth.routes.js
    │   ├── account.routes.js
    │   └── transaction.routes.js
    ├── services/
    │   └── email.service.js           # Optional Gmail OAuth2 transporter
    └── utils/
        └── pagination.js              # Pagination parsing and response metadata
```

---

## Getting Started

### Prerequisites

- **Node.js** v18+
- **MongoDB Replica Set** (MongoDB Atlas or a local replica set — required by MongoDB for multi-document ACID transactions)

### Installation

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Fill in `MONGO_URI` and `JWT_SECRET` (email variables are optional; if omitted, email sending is skipped gracefully).

3. Start the server:
   ```bash
   # Development (with nodemon)
   npm run dev

   # Production
   npm start
   ```

---

## API Reference

### Health Check

| Method | Endpoint | Auth | Description |
| ------ | -------- | ---- | ----------- |
| `GET`  | `/`      | No   | Service health check |

### Authentication (`/api/auth`)

| Method | Endpoint | Auth | Body / Notes |
| ------ | -------- | ---- | ------------ |
| `POST` | `/api/auth/register` | No | `{ "name", "email", "password" }` — creates user, sets `HttpOnly` cookie, returns JWT |
| `POST` | `/api/auth/login` | No | `{ "email", "password" }` — sets `HttpOnly` cookie, returns JWT |
| `POST` | `/api/auth/logout` | Optional | Blacklists active token (idempotent) and clears cookie |

### Accounts (`/api/accounts`)

All account endpoints require a valid JWT (cookie or `Authorization: Bearer <token>`).

| Method | Endpoint | Query / Params | Description |
| ------ | -------- | -------------- | ----------- |
| `POST` | `/api/accounts` | Body: `{ "currency"?: "INR" }` | Create a new account for the logged-in user |
| `GET`  | `/api/accounts` | `?page=1&limit=10&status=ACTIVE` | Paginated list of the user's accounts |
| `GET`  | `/api/accounts/balance/:accountId` | `:accountId` | Derive current balance from the ledger |

### Transactions (`/api/transactions`)

All transaction endpoints require authentication.

| Method | Endpoint | Query / Body | Description |
| ------ | -------- | ------------ | ----------- |
| `POST` | `/api/transactions` | `{ "fromAccount", "toAccount", "amount", "idempotencyKey" }` | Atomic transfer between accounts (verifies ownership, balance, currency, and status) |
| `GET`  | `/api/transactions` | `?page=1&limit=10&accountId=<id>&status=COMPLETED&type=DEBIT` | Paginated transaction history (`type` filter applies when `accountId` is passed) |
| `GET`  | `/api/transactions/:transactionId` | `:transactionId` | Fetch a single transaction and its `DEBIT`/`CREDIT` ledger entries |
| `POST` | `/api/transactions/system/initial-funds` | `{ "toAccount", "amount", "idempotencyKey" }` | System-user-only endpoint to credit initial funds into an account |

#### Example: Paginated Transaction History Response

`GET /api/transactions?page=1&limit=10&status=COMPLETED`

```json
{
  "transactions": [
    {
      "_id": "67a1b2c3d4e5f67890123456",
      "fromAccount": {
        "_id": "67a1b2c3d4e5f67890123401",
        "currency": "INR",
        "status": "ACTIVE"
      },
      "toAccount": {
        "_id": "67a1b2c3d4e5f67890123402",
        "currency": "INR",
        "status": "ACTIVE"
      },
      "status": "COMPLETED",
      "amount": 500,
      "idempotencyKey": "txn-001",
      "createdAt": "2026-12-07T11:30:00.000Z",
      "updatedAt": "2026-12-07T11:30:00.000Z"
    }
  ],
  "pagination": {
    "total": 1,
    "page": 1,
    "limit": 10,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPrevPage": false
  }
}
```
