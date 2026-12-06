# REST API surface (current implementation)

Base path: `/api/v1` · OpenAPI UI: `/docs`

| Method | Path | Access | Behavior |
|---|---|---|---|
| GET | `/health` | Public | Basic API health response |
| GET | `/health/live` | Public | Process liveness |
| GET | `/health/ready` | Public | PostgreSQL readiness; returns HTTP 503 if the database is unavailable |
| GET | `/products` | Public | Published catalog list with query, category, page and limit parameters |
| GET | `/products/:slug` | Public | Published product detail, variants, available inventory and approved reviews |
| GET | `/cart` | Bearer access token | Get or create the authenticated customer's cart |
| POST | `/cart/items` | Bearer access token | Add a published product variant; quantity must be 1–99 |
| PATCH | `/cart/items/:variantId` | Bearer access token | Set a cart line quantity to 1–99 |
| DELETE | `/cart/items/:variantId` | Bearer access token | Remove a cart line |
| DELETE | `/cart` | Bearer access token | Empty the current cart |
| POST | `/auth/register` | Public, throttled | Create customer account, hash password, create refresh session |
| POST | `/auth/login` | Public, throttled | Verify Argon2id password and issue access/refresh tokens |
| POST | `/auth/refresh` | Refresh cookie, throttled | Rotate opaque refresh session and issue short-lived access token |
| POST | `/auth/logout` | Refresh cookie, throttled | Revoke current refresh session |
| GET | `/auth/me` | Bearer access token | Return current active user profile and roles |

The cart is persisted per authenticated customer. It stores variant references and quantities; current prices and available inventory are calculated when the cart is read. Cart quantities are not inventory reservations, and stock must be revalidated and reserved during checkout. Guest carts, guest-to-account cart merging, checkout, order creation, payment webhook routes, refunds and admin CRUD routes are not yet implemented. The storefront currently provides login/registration/profile/logout, cart management and product-detail add-to-cart UI. The inventory service exposes internal transactional reserve, release and commit operations for future checkout orchestration. Payment and shipping are provider contracts only.
