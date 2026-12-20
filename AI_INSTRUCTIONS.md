# TxtEarn — AI Instructions

You are continuing development of TxtEarn, a MERN-stack text-based social media platform. Follow the GLOBAL INSTRUCTIONS and approved business rules at all times.

---

## Project Overview
- **Brand:** TxtEarn | **Tagline:** Share. Connect. Earn.
- **Stack:** React + Tailwind (frontend), Node/Express + MongoDB/Mongoose + Socket.io (backend)
- **Repo layout:** `backend/`, `frontend/`, root docs (`PROJECT_SPEC.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `DEVELOPMENT_PROGRESS.md`, `AI_INSTRUCTIONS.md`, `.gitignore`)

---

## Mandatory Rules for Every Prompt

1. Inspect `PROJECT_SPEC.md`, `DEVELOPMENT_PROGRESS.md`, and relevant docs before starting.
2. Preserve existing working code; do not recreate features unnecessarily.
3. Implement complete functionality: frontend, backend, database, API, validation, loading/empty/error states.
4. Never calculate earnings/wallet balances with frontend-only logic.
5. Never expose secrets, API keys, DB credentials, or private env vars.
6. No fake data in production functionality (seed data OK for dev/testing).
7. Keep UI responsive (desktop, tablet, mobile).
8. Avoid unnecessary dependencies.
9. Do not break previously completed features.
10. Test new features and integration; update docs and `DEVELOPMENT_PROGRESS.md` after each prompt.
11. Do not claim completion without testing.
12. Never guarantee earnings, views, or worldwide payout availability.

---

## Approved Business Rules (do not change)

- First 5 posts free per rolling 24h; each additional post costs ₱10.
- Max post length 50 chars (configurable).
- Creator allocation 60%; platform 40% (eligible net ad revenue).
- Boost: 90% platform, 10% reader reward pool.
- Reader mission: 10 min / 100 max activities per rolling 24h.
- Boost starting budget $0.29/day (configurable).
- Minimum withdrawal $1 (provider-dependent).
- Payments: PayMongo + supported bank payouts.
- Boost supports cancellation + eligible unused-balance refunds.
- No follower requirement for monetization.
- Organic reach available; Boost optional.

---

## Key Files
- `backend/server.js` — app entry, routes, Socket.io, health endpoint
- `backend/config/db.js` — Mongoose connection
- `backend/middleware/auth.js` — JWT authenticate/authorize, token generation
- `backend/middleware/errorHandler.js` — centralized error handler
- `backend/models/*.js` — 19 Mongoose models
- `backend/routes/*.js` — Express routes
- `backend/controllers/*.js` — request handlers
- `backend/validators/*.js` — express-validator schemas
- `frontend/src/services/api.js` — axios client (withCredentials, auth refresh)
- `frontend/src/context/AuthContext.jsx` — auth state
- `frontend/src/context/SocketContext.jsx` — Socket.io client

---

## Conventions
- Backend: ESM (`"type": "module"`), async/await, `next(err)` for errors.
- Frontend: Vite + React Router, Tailwind classes, axios with credentials.
- Env: copy `.env.example` to `.env`; never commit `.env`.
- DB name: `txt_earn` (no spaces — MongoDB invalid).
