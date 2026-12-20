# TxtEarn — API Documentation

Base URL: `http://localhost:5000/api` (development)  
Auth: JWT access token in httpOnly cookie (`accessToken`); refresh via `refreshToken` cookie.  
All mutating endpoints send/receive JSON. Errors follow `{ success: false, message, errors? }`.

---

## Health
`GET /health` — Returns API status. No auth required.

---

## Authentication
`POST /auth/register` — `{ email, username, password, displayName? }` → 201 user  
`POST /auth/login` — `{ email, password }` → 200 user (sets cookies)  
`POST /auth/logout` — clears cookies → 200  
`GET /auth/me` — requires auth → 200 `{ user }`  
`POST /auth/refresh` — refreshes access token via cookie → 200  
`POST /auth/forgot-password` — `{ email }` → 200 (placeholder; email provider not configured)  
`POST /auth/reset-password` — 501 not yet configured  
`POST /auth/change-password` — auth; `{ currentPassword, newPassword }` → 200

---

## Users
`GET /users/me` — auth → current user profile  
`PUT /users/me` — auth; updatable: `displayName, bio, avatar, country` → 200  
`GET /users/:id` — optional auth → public profile  
`GET /users/search?q=` — optional auth → list  
`GET /users/:id/posts` — optional auth → user's posts  
`GET /users/me/wallet` — auth → placeholder

---

## Posts
`POST /posts` — auth; `{ content, mediaUrls? }` → 201.  
Business rule: first 5 posts per rolling 24h free; each additional post costs ₱10 (wallet debited). Max 50 chars, max 4 media.

`GET /posts` — optional auth → paginated feed  
`GET /posts/cost-info` — auth → free/paid status for current user  
`GET /posts/:id` — optional auth → single post  
`PUT /posts/:id` — auth (owner) → update content  
`DELETE /posts/:id` — auth (owner/admin) → soft delete

---

## Likes
`POST /likes` — auth; `{ postId? \| commentId? }` → toggle like  
`GET /likes/post/:postId` — optional auth → post likers  
`GET /likes/comment/:commentId` — optional auth → comment likers

---

## Comments
`POST /comments` — auth; `{ postId, content, parent? }` → 201  
`GET /comments/post/:postId` — optional auth → top-level comments  
`PUT /comments/:commentId` — auth (owner) → update  
`DELETE /comments/:commentId` — auth (owner/admin) → soft delete

---

## Follows
`POST /follows/:userId/follow` — auth → follow user  
`POST /follows/:userId/unfollow` — auth → unfollow  
`GET /follows/:userId/followers` — optional auth → followers  
`GET /follows/:userId/following` — optional auth → following  
`GET /follows/:userId/status` — optional auth → `{ following: boolean }`

---

## Reposts
`POST /reposts` — auth; `{ postId }` → 201  
`DELETE /reposts/:repostId` — auth (owner) → remove  
`GET /reposts/post/:postId` — optional auth → reposters

---

## Bookmarks
`POST /bookmarks/:postId` — auth → toggle bookmark  
`GET /bookmarks/me` — auth → user's bookmarked posts

---

## Views
`POST /views` — optional auth; `{ postId }` → record view  
`GET /views/post/:postId` — optional auth → view count

---

## Ads
`GET /ads` — optional auth → ad impressions  
`POST /ads` — optional auth; `{ postId, campaign?, revenue?, currency? }` → record impression

---

## Earnings
`GET /earnings/me` — auth → creator earnings  
`GET /earnings/:earningId` — auth → single earning  
`POST /earnings/finalize` — admin → finalize pending earnings

---

## Reader Missions
`GET /missions/me` — auth → current mission  
`GET /missions/me/progress` — auth → progress  
`POST /missions/activity` — auth → record activity  
`POST /missions/claim-reward` — auth → claim reward

---

## Reader Rewards
`GET /rewards/me` — auth → rewards  
`POST /rewards/:rewardId/claim` — auth → mark paid

---

## Boost
`POST /boost` — auth; `{ postId, budget }` → create campaign  
`GET /boost/me` — auth → my campaigns  
`GET /boost/:campaignId` — auth → campaign detail  
`POST /boost/:campaignId/cancel` — auth (owner) → cancel + unused-balance refund  
`GET /boost/stats` — auth → campaign stats

---

## Wallets
`GET /wallets/me` — auth → wallet balance  
`POST /wallets/credit` — auth → credit (demo)  
`POST /wallets/debit` — auth → debit

---

## Transactions
`GET /transactions/me` — auth → paginated  
`GET /transactions/:transactionId` — auth → single

---

## Payouts
`POST /payouts/request` — auth; `{ amount, method: paymongo\|bank }` → request (min $1)  
`GET /payouts/me` — auth → my payouts  
`GET /payouts/:payoutId` — auth → single  
`POST /payouts/:payoutId/cancel` — auth → cancel pending  
`POST /payouts/:payoutId/process` — admin → mark completed

*PayMongo / bank payout integration requires provider credentials (not yet configured).*

---

## Notifications
`GET /notifications/me` — auth → paginated + unread count  
`PUT /notifications/:notificationId/read` — auth → mark read  
`PUT /notifications/me/read-all` — auth → mark all read  
`DELETE /notifications/:notificationId` — auth → delete

---

## Reports
`POST /reports` — auth; `{ reportedUser?, reportedPost?, reason, description? }` → 201  
`GET /reports/me` — auth → my reports  
`GET /reports` — admin → all reports  
`POST /reports/:reportId/review` — auth (admin) → `{ status }`

---

## Admin
`GET /admin/stats` — auth (admin) → platform stats  
`GET /admin/logs` — auth (admin) → admin action logs

---

## Response Conventions

Success: `{ success: true, message?, ...data }`  
Error: `{ success: false, message, errors?: [{ field, message }] }`  
HTTP status: 200 OK, 201 Created, 400 validation, 401 auth, 403 forbidden, 404 not found, 409 conflict, 402 payment required, 501 not implemented, 500 server error.

---

## Security Notes

- Access and refresh tokens are httpOnly cookies; not readable by frontend JS.
- `withCredentials: true` required on cross-origin requests.
- Rate limits: 300 req/15min global; 20 auth attempts/15min.
- No API keys or secrets are exposed in responses.
