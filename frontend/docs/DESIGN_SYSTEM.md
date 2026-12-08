# Design System — Ledger (Dark Obsidian Bento)

## 1. Visual Direction & Material Palette

Ledger uses a minimal, high-contrast dark obsidian bento interface grounded in deep matte charcoal surfaces (`#121315`, `#191b1d`, `#222427`), electric chartreuse lime (`#c9f269`) for active selection states, and electric cobalt (`#4f6df5`) for primary action surfaces.

Every element on screen represents real backend capabilities (`GET /api/accounts/`, `GET /api/accounts/balance/:accountId`, `GET /api/transactions/`, `GET /api/transactions/:transactionId`, `POST /api/accounts/`, `POST /api/transactions/`). No synthetic charts, calendars, or placeholder metrics are rendered.

## 2. Design Tokens (`src/styles/tokens.css`)

- **Surfaces:** `#121315` backdrop, `#191b1d` framed stage, `#222427` cards, `#2a2d31` sub-tiles, `#151719` inputs and table headers.
- **Accents:** `#4f6df5` cobalt primary actions & featured tiles; `#c9f269` lime active rail buttons, filter pills, and links.
- **Typography & Motion:** Self-hosted `Inter Variable`, tabular figures (`tnum`), `140–240ms` `cubic-bezier(0.22, 1, 0.36, 1)` transitions, subtle route-mount fade-slide (`page-enter`), diagonal `↗` hover nudges, and `prefers-reduced-motion` support.
