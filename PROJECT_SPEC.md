# TxtEarn — Project Specification

**Brand:** TxtEarn  
**Tagline:** Share. Connect. Earn.  
**Platform:** Text-based social media  
**Technology:** MERN Stack (MongoDB, Express.js, React, Node.js) + Socket.io + Tailwind CSS  
**UI Inspiration:** X.com (original branding and design)

---

## Purpose
TxtEarn is a complete text-based social media platform where users share short text posts, connect with others, and earn from creator revenue and reader missions. The platform is developed through 12 comprehensive prompts executed sequentially. This document is the foundation produced by **Prompt 1**.

---

## Approved Business Rules (Global)

| Rule | Value |
|------|-------|
| Free posts per rolling 24 hours | First 5 posts are free |
| Cost per additional post | ₱10 |
| Maximum post length | 50 characters (configurable) |
| Creator revenue allocation | 60% of finalized eligible net advertising revenue |
| Platform allocation | 40% |
| Boost revenue allocation | 90% platform, 10% reader reward pool |
| Reader mission target | 10 minimum, 100 maximum valid activities per rolling 24 hours |
| Proposed Boost starting budget | $0.29 per day (configurable) |
| Minimum withdrawal target | $1 (subject to payment provider requirements) |
| Payment services | PayMongo and supported bank payout integrations |
| Boost campaigns | Support cancellation and eligible unused-balance refunds |
| Follower requirement for monetization | None |
| Organic reach | Available without Boost (Boost is optional) |
| Brand name | TxtEarn |
| Tagline | Share. Connect. Earn |

**Important:** Never guarantee earnings, views, or worldwide payout availability. Financial calculations must use actual finalized revenue, funded reward pools, and verified transactions.

---

## Folder Architecture

### Frontend (`frontend/`)
- `components/` — Reusable UI components
- `pages/` — Page-level route components
- `layouts/` — Layout wrappers
- `context/` — React context providers (Auth, Socket)
- `hooks/` — Custom React hooks
- `services/` — API client and service layer
- `utils/` — Utility functions
- `assets/` — Static assets
- `styles/` — Global styles (Tailwind)

### Backend (`backend/`)
- `config/` — Database and Socket.io configuration
- `models/` — Mongoose data models (19 collections)
- `controllers/` — Route request handlers
- `routes/` — Express route definitions
- `middleware/` — Auth, validation, error handling, rate limiting
- `services/` — Business logic services
- `utils/` — Logger, sanitization, helpers
- `validators/` — express-validator schemas
- `jobs/` — Background jobs (future phases)

---

## Core Features (Foundation — Prompt 1)

- User registration, login, logout, profile management (JWT + httpOnly cookies)
- Create, read, update, delete text posts (max 50 chars)
- Post cost logic: first 5 free per rolling 24h, then ₱10 each (wallet-backed)
- Likes, comments, follows, reposts, bookmarks
- Post view tracking
- Ad impression recording
- Creator earnings tracking (pending/finalized/paid)
- Reader missions & rewards (10–100 activities per 24h)
- Boost campaigns (create, cancel, refund)
- Wallets, transactions, payouts (PayMongo / bank)
- Notifications, reports, admin logs
- Socket.io real-time events
- Centralized error handling, rate limiting, CORS, helmet, input sanitization

---

## Security

- Password hashing with bcrypt (12 salt rounds)
- JWT access + refresh tokens in httpOnly, secure cookies
- Authentication and authorization middleware
- express-validator request validation
- express-rate-limit (global + auth-specific)
- CORS with credentials
- Helmet security headers
- Input sanitization (xss)
- Centralized error logging
- No secrets committed (`.env` gitignored; `.env.example` provided)

---

## Acceptance Criteria (Prompt 1)

- [x] Frontend runs and builds (`npm run build`)
- [x] Backend runs (`node server.js`)
- [x] MongoDB connects (via `MONGODB_URI`)
- [x] API health endpoint works (`GET /health` → 200)
- [x] Environment variables documented (`.env.example`)
- [x] Database structure organized (19 Mongoose models)
- [x] No secrets committed (`.env` and `node_modules` gitignored)

---

## What Remains (Future Prompts)

- PayMongo and bank payout provider integration (credentials not yet configured)
- Email service for password reset
- Ad delivery network integration
- Actual payout processing (provider-dependent)
- Background jobs for earnings finalization and mission reset

---

**Never commit real API keys, database credentials, or secrets.**
