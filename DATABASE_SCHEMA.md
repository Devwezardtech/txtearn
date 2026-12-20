# TxtEarn — Database Schema

Database: MongoDB (Mongoose).  
Database name: `txt_earn` (configurable via `MONGODB_DB_NAME`).  
All collections use `timestamps` (`createdAt`, `updatedAt`).

---

## 1. Users
Stores platform users.

| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| email | String | yes | unique | lowercase |
| username | String | yes | unique | 3–20 chars, alphanumeric + `_` |
| displayName | String | no | | max 50 |
| password | String | yes | | hashed, `select: false` |
| bio | String | no | | max 160 |
| avatar | String | no | | URL |
| role | String | yes | | `user` \| `admin`, default `user` |
| isActive | Boolean | yes | | default `true` |
| emailVerified | Boolean | no | | default `false` |
| country | String | no | | |
| freePostsUsed | Number | no | | rolling window counter |
| freePostsWindowStart | Date | no | | window start |

---

## 2. Posts
Text-based posts (max 50 characters).

| Field | Type | Index | Notes |
|-------|------|-------|-------|
| user | ObjectId → User | yes | author |
| content | String | text | max 50 |
| mediaUrls | [String] | | max 4 |
| isBoosted | Boolean | | default false |
| boostCampaign | ObjectId → BoostCampaign | | |
| isDeleted | Boolean | | soft delete |
| viewsCount | Number | | default 0 |
| likesCount | Number | | default 0 |
| commentsCount | Number | | default 0 |
| repostsCount | Number | | default 0 |
| bookmarksCount | Number | | default 0 |

Indexes: `{user, createdAt}`, `{createdAt}`, `{isBoosted}`, `{content: text}`.

---

## 3. Comments
| Field | Type | Index |
|-------|------|-------|
| post | ObjectId → Post | yes |
| user | ObjectId → User | |
| parent | ObjectId → Comment | | nested replies |
| content | String | max 280 |
| isDeleted | Boolean | |
| likesCount | Number | |

Indexes: `{post, createdAt}`, `{user, createdAt}`.

---

## 4. Likes
| Field | Type | Index |
|-------|------|-------|
| user | ObjectId → User | |
| post | ObjectId → Post | partial unique |
| comment | ObjectId → Comment | partial unique |

A like targets either a post or a comment.

---

## 5. Follows
| Field | Type | Index |
|-------|------|-------|
| follower | ObjectId → User | unique pair |
| following | ObjectId → User | unique pair |

Users cannot follow themselves (pre-save hook).

---

## 6. Reposts
| Field | Type | Index |
|-------|------|-------|
| user | ObjectId → User | unique pair |
| post | ObjectId → Post | unique pair |

---

## 7. Bookmarks
| Field | Type | Index |
|-------|------|-------|
| user | ObjectId → User | unique pair |
| post | ObjectId → Post | unique pair |

---

## 8. PostViews
| Field | Type | Index |
|-------|------|-------|
| post | ObjectId → Post | yes |
| user | ObjectId → User | partial unique (anonymous by IP) |
| ip | String | |
| userAgent | String | |

---

## 9. AdImpressions
| Field | Type | Index |
|-------|------|-------|
| post | ObjectId → Post | yes |
| user | ObjectId → User | |
| campaign | ObjectId → BoostCampaign | |
| revenue | Number | default 0 |
| currency | String | default USD |
| servedAt | Date | |

---

## 10. CreatorEarnings
| Field | Type | Index |
|-------|------|-------|
| user | ObjectId → User | yes |
| post | ObjectId → Post | |
| amount | Number | min 0 |
| currency | String | default USD |
| status | String | `pending` \| `finalized` \| `paid` |
| periodStart | Date | |
| periodEnd | Date | |
| paidAt | Date | |

---

## 11. ReaderMissions
| Field | Type | Index |
|-------|------|-------|
| user | ObjectId → User | yes |
| periodStart | Date | unique per user/period |
| periodEnd | Date | unique per user/period |
| activitiesCount | Number | default 0 |
| targetMin | Number | default 10 |
| targetMax | Number | default 100 |
| completed | Boolean | default false |
| rewardClaimed | Boolean | default false |

---

## 12. ReaderRewards
| Field | Type | Index |
|-------|------|-------|
| user | ObjectId → User | yes |
| mission | ObjectId → ReaderMission | |
| amount | Number | min 0 |
| currency | String | default USD |
| status | String | `pending` \| `paid` |
| paidAt | Date | |

---

## 13. BoostCampaigns
| Field | Type | Index |
|-------|------|-------|
| advertiser | ObjectId → User | yes |
| post | ObjectId → Post | |
| budget | Number | min 0 |
| spent | Number | default 0 |
| impressions | Number | default 0 |
| clicks | Number | default 0 |
| status | String | `active` \| `completed` \| `cancelled` \| `refunded` |
| startDate | Date | |
| endDate | Date | |
| refundAmount | Number | default 0 |

---

## 14. Wallets
| Field | Type | Index |
|-------|------|-------|
| user | ObjectId → User | unique |
| balance | Number | default 0, min 0 |
| currency | String | default USD |
| frozenBalance | Number | default 0, min 0 |

---

## 15. Transactions
| Field | Type | Index |
|-------|------|-------|
| user | ObjectId → User | yes |
| wallet | ObjectId → Wallet | |
| type | String | `deposit` \| `withdrawal` \| `earning` \| `reward` \| `boost_spend` \| `boost_refund` |
| amount | Number | |
| currency | String | default USD |
| status | String | `pending` \| `completed` \| `failed` \| `reversed` |
| reference | String | |
| description | String | |
| metadata | Mixed | |

---

## 16. Payouts
| Field | Type | Index |
|-------|------|-------|
| user | ObjectId → User | yes |
| wallet | ObjectId → Wallet | |
| amount | Number | min 0 |
| currency | String | default USD |
| method | String | `paymongo` \| `bank` |
| providerReference | String | |
| status | String | `pending` \| `completed` \| `failed` |
| requestedAt | Date | |
| processedAt | Date | |
| failureReason | String | |

---

## 17. Notifications
| Field | Type | Index |
|-------|------|-------|
| user | ObjectId → User | yes |
| type | String | `like` \| `comment` \| `follow` \| `mention` \| `repost` \| `earning` \| `reward` \| `boost` \| `system` \| `withdrawal` |
| title | String | |
| message | String | |
| data | Mixed | |
| isRead | Boolean | |
| readAt | Date | |

---

## 18. Reports
| Field | Type | Index |
|-------|------|-------|
| reporter | ObjectId → User | |
| reportedUser | ObjectId → User | |
| reportedPost | ObjectId → Post | |
| reason | String | `spam` \| `harassment` \| `hate_speech` \| `violence` \| `misinformation` \| `impersonation` \| `other` |
| description | String | |
| status | String | `open` \| `reviewed` \| `dismissed` \| `actioned` |
| reviewedBy | ObjectId → User | |
| reviewedAt | Date | |

---

## 19. AdminLogs
| Field | Type | Index |
|-------|------|-------|
| admin | ObjectId → User | |
| action | String | |
| targetType | String | |
| targetId | ObjectId | |
| details | Mixed | |
| ip | String | |

---

## Design Notes

- Soft deletes (`isDeleted`) used for posts and comments.
- Creator revenue uses 60% allocation; platform 40%.
- Boost revenue: 90% platform, 10% reader reward pool.
- Reader missions: 10 minimum / 100 maximum activities per rolling 24h.
- Minimum withdrawal: $1 (subject to provider requirements).
- Financial figures stored as Numbers; production should use decimal/currency-safe handling.
