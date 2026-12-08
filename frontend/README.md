# Ledger Frontend (Next.js 15 App Router)

Independent Next.js 15 (App Router + TypeScript) frontend for the existing `Backend_Ledger` Express & MongoDB service. Runs both the Next.js frontend and the unmodified Express backend from a **single terminal**.

## Architecture & Backend Protection

- All frontend code, dependencies, build tooling, tests, and documentation reside exclusively inside `frontend/`.
- The original backend (`src/`, `server.js`, root `package.json`) is strictly untouched and read-only.
- Browser requests target the same origin (`/api/*` and `/healthz`), which Next.js rewrites (`next.config.ts`, with `skipTrailingSlashRedirect: true`) directly to the backend (`http://127.0.0.1:3000` by default) while preserving `HttpOnly`, `SameSite=Strict` cookies, trailing slashes, HTTP methods, and status codes.

## Prerequisites

### Backend Prerequisites (unmodified repository)
- **Node.js** 18+
- **MongoDB Replica Set** (Atlas or local replica set — required for multi-document ACID transactions)
- Backend `.env` at repository root with `MONGO_URI` and `JWT_SECRET` (optional Gmail OAuth2 vars: `EMAIL_USER`, `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN`).

### Single-Terminal Startup

Run everything from one terminal inside `frontend/`:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

What `npm run dev` (`scripts/run-stack.mjs dev`) does:
1. Checks if the backend is already listening at `BACKEND_URL` (`http://127.0.0.1:3000` by default). If not, it automatically spawns `node server.js` in the parent repository directory (`..`).
2. Launches Next.js dev mode on `http://localhost:5173` (`PORT` env var overrides).
3. Prefixes logs with `[backend]` and `[frontend]` and shuts down spawned child processes cleanly on `SIGINT`/`SIGTERM`.

For production mode from a single terminal:
```bash
cd frontend
npm run build
npm run start
```

## Scripts

- `npm run dev` — Start both backend (`../server.js`, if not already up) and Next.js dev server (`http://localhost:5173`) from a single terminal
- `npm run dev:frontend` — Start only Next.js dev server (`http://localhost:5173`)
- `npm run build` — Build production Next.js App Router bundle into `frontend/.next`
- `npm run start` — Start both backend (`../server.js`, if not already up) and production Next.js server (`http://localhost:5173`)
- `npm run start:frontend` — Start only the production Next.js server
- `npm run typecheck` — Run strict TypeScript checking (`tsc --noEmit`)
- `npm test` — Run Vitest unit & component tests
- `npm run test:e2e` — Run Playwright end-to-end tests across desktop (`1440×900`) and mobile (`390×844`, `320×640`) viewports

## Documentation

- [Backend Contract](docs/BACKEND_CONTRACT.md)
- [Backend Limitations](docs/BACKEND_LIMITATIONS.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [Verification Report](docs/VERIFICATION_REPORT.md)
