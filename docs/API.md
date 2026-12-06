# REST API surface (current implementation)

Base path: `/api/v1` · OpenAPI UI: `/docs`

| Method | Path | Access | Behavior |
|---|---|---|---|
| GET | `/health` | Public | API liveness response |
| GET | `/products` | Public | Published catalog list with query, category, page and limit parameters |
| GET | `/products/:slug` | Public | Published product detail, variants, inventory and approved reviews |
| POST | `/auth/register` | Public, throttled | Create customer account, hash password, create refresh session |
| POST | `/auth/login` | Public, throttled | Verify Argon2id password and issue access/refresh tokens |
| POST | `/auth/refresh` | Refresh cookie, throttled | Rotate opaque refresh session and issue short-lived access token |
| POST | `/auth/logout` | Refresh cookie, throttled | Revoke current refresh session |
| GET | `/auth/me` | Bearer access token | Return current active user profile and roles |

The inventory service currently exposes internal transactional reserve, release and commit operations for future checkout orchestration; it is not a public API route. Payment and shipping are provider contracts only. Order creation, cart, checkout, payment webhook routes, refunds and admin CRUD routes are not yet implemented.
