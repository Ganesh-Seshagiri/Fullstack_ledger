# Ledger

A simple banking and transaction ledger web app. You can create accounts, check balances, transfer money between accounts, and view payment history.

It uses **Node.js + Express + MongoDB** for the backend API and **Next.js** for the web interface.

---

## What You Need

- **Node.js** 18 or newer
- **MongoDB** (Atlas or local setup with a Replica Set, which MongoDB requires for safe money transfers)

---

## How to Run (Single Terminal)

### 1. Set up environment files

In the main project folder:

```bash
cp .env.example .env
npm install
```

Open `.env` and add your MongoDB connection string (`MONGO_URI`) and a secret key (`JWT_SECRET`).

In the `frontend` folder:

```bash
cd frontend
cp .env.example .env
npm install
```

### 2. Start everything together

From the `frontend` folder, run:

```bash
npm run dev
```

This starts **both** the backend (`http://localhost:3000`) and the frontend (`http://localhost:5173`) from one terminal.

Open **http://localhost:5173** in your browser.

---

## What It Does

- **Accounts:** Sign up, log in, and create accounts (`INR`).
- **Live Balances:** Calculates each account's balance directly from its debit and credit records.
- **Safe Transfers:** Moves money between active accounts in one atomic step and prevents duplicate charges if a request is retried.
- **History & Details:** View all transfers with filters by account, status, or direction (`DEBIT` / `CREDIT`), and inspect individual ledger records.

---

## Project Folders

```text
Backend_Ledger/
├── server.js        # Starts the backend server
├── src/             # Backend API routes, controllers, and database models
└── frontend/        # Next.js web app (also runs the backend on `npm run dev`)
```

---

## Common Commands

Run these inside `frontend/`:

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts backend + frontend together in dev mode |
| `npm run build` | Builds the frontend for production |
| `npm run start` | Starts backend + built frontend together |
| `npm run typecheck` | Checks TypeScript types |
| `npm test` | Runs unit tests |
| `npm run test:e2e` | Runs browser end-to-end tests |

---

## API Overview

All API requests from the browser go through `http://localhost:5173/api/...`:

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`
- **Accounts:** `POST /api/accounts`, `GET /api/accounts`, `GET /api/accounts/balance/:accountId`
- **Transactions:** `POST /api/transactions`, `GET /api/transactions`, `GET /api/transactions/:transactionId`
- **Health check:** `GET /healthz`
