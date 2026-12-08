# Backend Contract — Ledger Frontend Integration

> **Authority:** Derived directly from the read-only local backend checkout (`server.js`, `src/app.js`, `src/routes/*`, `src/controllers/*`, `src/middleware/*`, `src/models/*`, `src/utils/pagination.js`).

## 1. Server & Availability

- **Default Port:** `3000` (`process.env.PORT || 3000`)
- **Required Backend Env Vars:** `MONGO_URI` (Replica Set required for multi-document ACID transactions), `JWT_SECRET`
- **Optional Backend Env Vars:** `NODE_ENV`, `EMAIL_USER`, `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN`
- **Frontend Proxy Strategy:**
  - `/api/*` -> proxies to `BACKEND_TARGET` (default `http://localhost:3000`) preserving cookies, headers, methods, and status codes.
  - `/healthz` (frontend-side proxy alias) -> rewrites to `GET /` on `BACKEND_TARGET` so the SPA can check backend availability without colliding with the SPA's own `/` route.

### `GET /` (proxied as `GET /healthz`)
- **Auth:** Public
- **200 OK:**
  ```json
  { "status": "ok", "message": "Ledger Service is up and running" }
  ```

---

## 2. Authentication (`/api/auth`)

Authentication issues a JWT signed with `HS256` (`expiresIn: "3d"`) in both:
1. An `HttpOnly`, `SameSite=Strict` (`secure` when `NODE_ENV === "production"`), 3-day cookie named `token`.
2. The JSON response body (`token`), accepted via `Authorization: Bearer <token>` if needed.

The frontend uses same-origin cookie authentication through the proxy and does **not** persist raw JWTs in `localStorage`.

### `POST /api/auth/register`
- **Auth:** Public
- **Request Body:**
  ```json
  { "name": "string", "email": "string", "password": "string" }
  ```
- **Validation Rules (`user.model.js` & `auth.controller.js`):**
  - `name`, `email`, `password` all required (`400`: `"Name, email, and password are required"`).
  - `email`: trimmed, lowercased, regex `/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/`.
  - `password`: minimum length 6 characters.
- **201 Created:**
  ```json
  {
    "user": { "_id": "ObjectId", "email": "string", "name": "string" },
    "token": "jwt"
  }
  ```
- **422 Unprocessable Entity (Duplicate Email):**
  ```json
  { "message": "User already exists with email.", "status": "failed" }
  ```
- **400 Bad Request:** ValidationError messages joined with `", "`.

### `POST /api/auth/login`
- **Auth:** Public
- **Request Body:**
  ```json
  { "email": "string", "password": "string" }
  ```
- **200 OK:**
  ```json
  {
    "user": { "_id": "ObjectId", "email": "string", "name": "string" },
    "token": "jwt"
  }
  ```
- **400 Bad Request:** `{ "message": "Email and password are required" }`
- **401 Unauthorized:** `{ "message": "Email or password is INVALID" }`

### `POST /api/auth/logout`
- **Auth:** Optional (`token` cookie or `Authorization: Bearer`)
- **Behavior:** Idempotently upserts the token into `tokenBlackList` (3-day TTL) and clears the `token` cookie.
- **200 OK:** `{ "message": "User logged out successfully" }`

---

## 3. Accounts (`/api/accounts`)

All routes require `authMiddleware`. Invalid, missing, or blacklisted tokens return `401`.

### `GET /api/accounts/`
- **Query Parameters:**
  - `page` (optional integer >= 1, default `1`)
  - `limit` (optional integer 1..100, default `10`)
  - `status` (optional `ACTIVE` | `FROZEN` | `CLOSED`)
- **200 OK:**
  ```json
  {
    "accounts": [
      {
        "_id": "ObjectId",
        "user": "ObjectId",
        "status": "ACTIVE | FROZEN | CLOSED",
        "currency": "INR",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601"
      }
    ],
    "pagination": {
      "total": 0,
      "page": 1,
      "limit": 10,
      "totalPages": 0,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
  ```
- **400 Bad Request:** Invalid `status` query value.

### `POST /api/accounts/`
- **Request Body:** `{}` (or optional `{ "currency": "INR" }`; backend assigns `user: req.user._id`, `status: "ACTIVE"`, `currency: "INR"` by default).
- **201 Created:**
  ```json
  {
    "account": {
      "_id": "ObjectId",
      "user": "ObjectId",
      "status": "ACTIVE",
      "currency": "INR",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```

### `GET /api/accounts/balance/:accountId`
- **Params:** `accountId` (MongoDB ObjectId)
- **200 OK:**
  ```json
  {
    "accountId": "ObjectId",
    "currency": "INR",
    "balance": 0
  }
  ```
- **400 Bad Request:** `{ "message": "Invalid accountId format" }`
- **404 Not Found:** `{ "message": "Account not found" }` (also returned if owned by another user)

---

## 4. Transactions (`/api/transactions`)

All routes require `authMiddleware`; `/system/initial-funds` additionally requires `user.systemUser === true`.

### `POST /api/transactions/`
- **Request Body:**
  ```json
  {
    "fromAccount": "ObjectId",
    "toAccount": "ObjectId",
    "amount": 500,
    "idempotencyKey": "string"
  }
  ```
- **201 Created:**
  ```json
  {
    "message": "Transaction completed successfully",
    "transaction": {
      "_id": "ObjectId",
      "fromAccount": "ObjectId",
      "toAccount": "ObjectId",
      "status": "COMPLETED",
      "amount": 500,
      "idempotencyKey": "string",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Idempotent Replay Responses (matching `idempotencyKey` and `fromAccount`):**
  - `COMPLETED` -> `200 { "message": "Transaction already processed", "transaction": ... }`
  - `PENDING` -> `200 { "message": "Transaction is still processing" }` (note: `transaction` is omitted)
  - `FAILED` -> `500 { "message": "Transaction processing failed, please retry" }`
  - `REVERSED` -> `500 { "message": "Transaction was reversed, please retry" }`
  - Other -> `409 { "message": "Duplicate idempotency key" }`
- **Error Responses:**
  - `400`: Missing fields, invalid ObjectIds, same `fromAccount` and `toAccount`, non-positive/non-finite `amount`, inactive account (`ACTIVE` required), currency mismatch, insufficient balance (`"Insufficient balance. Current balance is X. Requested amount is Y"`).
  - `403`: `"Forbidden: you do not own the source account"`
  - `404`: `"Invalid fromAccount or toAccount"`
  - `409`: `"Idempotency key is already associated with another transaction"` or `"Duplicate idempotency key"`
  - `500`: `"Transaction could not be processed, please retry"`

### `GET /api/transactions/` *(Verified present in local checkout)*
- **Query Parameters:**
  - `page` (default `1`), `limit` (default `10`, max `100`)
  - `accountId` (optional ObjectId owned by user)
  - `status` (optional `PENDING` | `COMPLETED` | `FAILED` | `REVERSED`)
  - `type` (optional `DEBIT` | `CREDIT` — **requires `accountId`**; passing `type` without `accountId` returns `400`)
- **200 OK:**
  ```json
  {
    "transactions": [
      {
        "_id": "ObjectId",
        "fromAccount": { "_id": "ObjectId", "currency": "INR", "status": "ACTIVE" },
        "toAccount": { "_id": "ObjectId", "currency": "INR", "status": "ACTIVE" },
        "status": "COMPLETED",
        "amount": 500,
        "idempotencyKey": "string",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601"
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

### `GET /api/transactions/:transactionId` *(Verified present in local checkout)*
- **Params:** `transactionId` (ObjectId)
- **200 OK:**
  ```json
  {
    "transaction": {
      "_id": "ObjectId",
      "fromAccount": { "_id": "ObjectId", "user": "ObjectId", "currency": "INR", "status": "ACTIVE" },
      "toAccount": { "_id": "ObjectId", "user": "ObjectId", "currency": "INR", "status": "ACTIVE" },
      "status": "COMPLETED",
      "amount": 500,
      "idempotencyKey": "string",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    },
    "ledgerEntries": [
      {
        "_id": "ObjectId",
        "account": "ObjectId",
        "amount": 500,
        "transaction": "ObjectId",
        "type": "DEBIT | CREDIT",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601"
      }
    ]
  }
  ```
- **400 / 403 / 404:** Invalid format, not owner of either `fromAccount` or `toAccount`, or transaction not found.

### `POST /api/transactions/system/initial-funds`
- **Auth:** `authSystemUserMiddleware` (`systemUser === true`)
- **Request Body:**
  ```json
  { "toAccount": "ObjectId", "amount": 1000, "idempotencyKey": "string" }
  ```
- **201 Created:**
  ```json
  {
    "message": "Initial funds transaction completed successfully",
    "transaction": { ... }
  }
  ```
- **403 Forbidden:** `{ "message": "Forbidden access, not a system user" }`
- **404 Not Found:** `"Invalid toAccount"` or `"System user account not found"`
- **400 Bad Request:** Same account, non-ACTIVE account, currency mismatch, invalid amount/idempotencyKey.
