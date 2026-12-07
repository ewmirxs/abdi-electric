# REST API surface (current implementation)

Base path: `/api/v1` · OpenAPI UI: `/docs`

| Method | Path | Access | Behavior |
|---|---|---|---|
| GET | `/health` | Public | Basic API health response |
| GET | `/health/live` | Public | Process liveness |
| GET | `/health/ready` | Public | PostgreSQL readiness; returns HTTP 503 if the database is unavailable |
| GET | `/products` | Public | Published catalog list with query, category, page and limit parameters |
| GET | `/products/:slug` | Public | Published product detail, variants, available inventory and approved reviews |
| GET | `/cart/guest` | Public, HttpOnly guest cookie | Get or create a 30-day guest cart; the raw guest token is never stored in the database |
| POST | `/cart/guest/items` | Public, HttpOnly guest cookie | Add a published product variant to a guest cart; quantity must be 1–99 |
| PATCH | `/cart/guest/items/:variantId` | Public, HttpOnly guest cookie | Set a guest cart line quantity to 1–99 |
| DELETE | `/cart/guest/items/:variantId` | Public, HttpOnly guest cookie | Remove a guest cart line |
| DELETE | `/cart/guest` | Public, HttpOnly guest cookie | Empty a guest cart |
| GET | `/cart` | Bearer access token | Get or create the authenticated customer's cart |
| POST | `/cart/items` | Bearer access token | Add a published product variant; quantity must be 1–99 |
| PATCH | `/cart/items/:variantId` | Bearer access token | Set a cart line quantity to 1–99 |
| DELETE | `/cart/items/:variantId` | Bearer access token | Remove a cart line |
| DELETE | `/cart` | Bearer access token | Empty the current cart |
| POST | `/checkout/preview` | Bearer access token | Validate the signed-in customer's address, cart, live prices, available stock and total product weight; creates no order or reservation |
| POST | `/checkout/shipping-rates` | Bearer access token | Request shipping rates from the configured shipping provider |
| GET | `/admin/products/brands` | Bearer access token + ADMIN role | List brands for product creation |
| GET | `/admin/products/categories` | Bearer access token + ADMIN role | List categories for product creation |
| GET | `/admin/products` | Bearer access token + ADMIN role | List products, variants and internal inventory data |
| POST | `/admin/products` | Bearer access token + ADMIN role | Create a product as DRAFT with images, variants and opening stock |
| PATCH | `/admin/products/:productId` | Bearer access token + ADMIN role | Update product metadata and category assignments |
| POST | `/admin/products/:productId/publish` | Bearer access token + ADMIN role | Publish a product after active variants and inventory records exist |
| POST | `/admin/products/:productId/draft` | Bearer access token + ADMIN role | Return a product to DRAFT |
| PATCH | `/admin/products/:productId/variants/:variantId/inventory` | Bearer access token + ADMIN role | Adjust stock without reducing quantity below reserved stock; creates inventory movement and audit log |
| GET | `/orders` | Bearer access token | List up to 50 most recent orders owned by the signed-in customer |
| GET | `/orders/:number` | Bearer access token | Get one order by order number, scoped to the signed-in customer; payment secrets and raw provider events are never returned |
| GET | `/wishlist` | Bearer access token | List the customer's saved published products |
| POST | `/wishlist/:productId` | Bearer access token | Save a published product; repeated requests are idempotent |
| DELETE | `/wishlist/:productId` | Bearer access token | Remove a product from the wishlist |
| GET | `/addresses` | Bearer access token | List the signed-in customer's saved addresses |
| POST | `/addresses` | Bearer access token | Create a customer address; the first address is the default |
| PATCH | `/addresses/:id` | Bearer access token | Update an address or make it the default; details of order-linked addresses are immutable |
| DELETE | `/addresses/:id` | Bearer access token | Delete an unused address and promote another address if needed |
| POST | `/auth/register` | Public, throttled | Create customer account, hash password, create refresh session |
| POST | `/auth/login` | Public, throttled | Verify Argon2id password and issue access/refresh tokens |
| POST | `/auth/refresh` | Refresh cookie, throttled | Rotate opaque refresh session and issue short-lived access token |
| POST | `/auth/logout` | Refresh cookie, throttled | Revoke current refresh session |
| GET | `/auth/me` | Bearer access token | Return current active user profile and roles |

Guest carts are persisted for 30 days using a cryptographically random HttpOnly, SameSite=Strict cookie; only a SHA-256 token hash is stored. Guest cart items merge into the customer's cart transactionally on successful login or registration, with each line capped at 99 units and inactive/unpublished variants skipped. Authenticated carts are persisted per customer. Both cart types store variant references and quantities; current prices and available inventory are calculated when the cart is read. Cart quantities are not inventory reservations, and stock must be revalidated and reserved during checkout. Checkout does not create orders yet. Payment webhook routes, refunds, admin order mutations and fulfillment operations are not implemented. Admin product creation, metadata updates, draft/publish and stock adjustment endpoints are implemented and protected by the ADMIN role. The storefront currently provides login/registration/profile/logout, customer address management, wishlist, read-only order history, cart management and product-detail add-to-cart UI. The admin UI supports product creation, draft/publish workflow and stock adjustments behind the ADMIN role. The inventory service exposes internal transactional reserve, release and commit operations for future checkout orchestration. Payment and shipping are provider contracts only.


## Money and currency

All prices and totals are stored as non-negative integer minor units. The current Iran-first default is `IRT` (the commonly used Toman code, not an ISO-4217 currency); the existing storefront convention treats it as two fractional digits. ISO currencies use their ISO-defined minor-unit precision. Product JSON-LD omits price offers for non-ISO currency codes. Before accepting live payments, confirm whether the accounting unit should remain IRT (Toman) or change to IRR (Rial); changing that decision requires a deliberate data migration, not a display-only switch.
