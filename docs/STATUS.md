# Engineering delivery status

Last updated: 2026-12-09

## Implemented in this repository

- Next.js storefront shell with catalog listing/detail rendering, product metadata, Open Graph, product JSON-LD, robots and dynamic sitemap.
- Persian is the default document language and the storefront uses RTL direction; account and cart pages are connected to authentication, cart, wishlist, address book, checkout preview and read-only order APIs.
- Homepage category cards link to filtered catalog views backed by the API category-slug filter.
- Authenticated and guest cart APIs with persistent carts, add/update/remove/clear operations, quantity validation and calculated currency subtotals. Guest carts use a 30-day HttpOnly cookie with only a SHA-256 token hash stored server-side; guest lines merge transactionally into the customer cart after login or registration. Cart lines do not reserve inventory.
- Storefront account UI with login, registration, profile, logout, editable customer address book, wishlist, read-only order history and customer-scoped order detail pages. Addresses attached to existing orders are protected from detail changes and deletion.
- Storefront cart UI supports guests and signed-in customers, quantity changes, remove/clear actions, per-currency subtotals, advisory stock warnings and product-detail add-to-cart.
- Checkout preview validates address ownership, published variants, current prices, available inventory, single-currency carts and product shipping weight. It creates no order and reserves no inventory. Shipping-rate requests fail closed until a provider is configured.
- NestJS REST API bootstrap, version prefix, Swagger, DTO validation, Helmet, normalized CORS origins and global throttling.
- Health endpoints distinguish process liveness from PostgreSQL readiness.
- Customer registration/login API using Argon2id; opaque refresh sessions stored as SHA-256 hashes; refresh rotation, logout, active-profile endpoint and bearer-token guard.
- Role/permission relational models and reusable role guard primitives.
- PostgreSQL Prisma 7 schema and ordered SQL migration history covering 27 models; runtime clients use the PostgreSQL driver adapter and database URL is centralized in `prisma.config.ts`.
- New product variants default to the same `IRT` convention used by the admin product form and API; ISO currencies are formatted using currency-specific minor-unit precision, and non-ISO currencies are omitted from product price JSON-LD.
- Seed creates base CUSTOMER/ADMIN roles, ABDI ELECTRIC brand and seven electrical-product categories without fake demo inventory; the old demo product is retired to DRAFT without deleting historical references.
- PostgreSQL inventory constraints now enforce non-negative on-hand stock, non-negative reserved stock, reserved stock not exceeding on-hand stock, and a non-negative low-stock threshold at the database boundary.
- Atomic inventory reserve/release/commit operations with transactionally recorded inventory movements. Reservation lifecycle operations are serialized per SKU and use unique idempotency keys to prevent duplicate reserve/release/commit effects.
- Public catalog responses expose only calculated available stock, not raw inventory quantity, reserved quantity or low-stock thresholds.
- Integer-minor-unit money helpers and validation tests.
- Payment and shipping adapter contracts; unconfigured providers fail closed.
- Development and production Compose definitions, app Dockerfiles, unprivileged Node runtime users, API/storefront/Nginx health checks, Nginx reverse-proxy configuration and operational docs.
- Production Compose has separate one-time `migrate` and `seed` profiles. The seed refuses to silently promote an existing customer account; resetting an existing administrator password revokes its active sessions.
- Admin order detail endpoint and expandable dashboard view expose line items, delivery address and financial breakdown on demand, while continuing to omit provider references and raw payment events.
- Role-protected admin order queue with status filtering, a bounded recent-order list, totals and item counts, plus safe payment/shipment summaries; provider references and raw webhook payloads are excluded. The surface is intentionally read-only until transactional order/payment/shipping workflows are complete.
- Admin catalog UI and role-protected product/inventory APIs support product creation, draft/publish workflow, stock adjustments, inventory movements and audit logging.

- Order lifecycle implementation and test/release requirements are documented in `docs/ORDER_LIFECYCLE.md` and `docs/TESTING_AND_RELEASE.md`. These are design and release gates, not claims that the unimplemented workflows or browser tests have passed.

## Verification

- GitHub Actions CI run `47936450730` on commit `d306d6e1a6decef8ee38250dffae66cdc3c8b56c` completed successfully: `npm audit --audit-level=moderate`, Prisma 7 client generation, PostgreSQL 17 migrations, seed, 35 repository tests, API/storefront TypeScript checks and production builds, production Compose validation, both Docker image builds, API startup and PostgreSQL-backed API integration tests all passed.
- The integration suite exercises concurrent duplicate registration, guest-cart merge, catalog publication, concurrent default-address changes, checkout preview/fail-closed shipping, wishlist, RBAC, refresh rotation/replay rejection and inventory reserve/release/commit/idempotency/concurrency.
- A generated npm workspace `package-lock.json` is committed. CI and both production Docker builds use `npm ci` against this lockfile. PR #17 CI passed clean installation, dependency audit, migrations, tests, type checks, builds, Compose validation, both Docker image builds and PostgreSQL-backed API integration tests.
- PR #18 CI passed the order lifecycle schema migration, integration assertions for columns and indexes, idempotency uniqueness and immutable address snapshot read, plus all existing tests, type checks, builds and both production Docker image builds.

## Not verified / still required

- Browser-level Playwright E2E tests, accessibility checks and real-device/browser testing remain outstanding.
- Checkout does not create orders; payment collection, signed webhook handling, reconciliation, refunds and failure recovery are not implemented. The order schema now has nullable idempotency, immutable address-snapshot and reservation-expiry fields as groundwork only; no route consumes them yet.
- Shipping provider adapters, shipment creation and live tracking are not configured.
- Password reset, email verification and reviews UI remain outstanding.
- Complete English locale routes and translation coverage are outstanding; RTL behavior, currency/tax/shipping locale policies need review.
- The current dependency tree passes `npm audit --audit-level=moderate`. SAST, DAST, threat modeling, accessibility, load tests and Core Web Vitals against staging remain outstanding.
- Production DNS, TLS, secrets, monitoring, alerting, backups, restore drills and external provider credentials must be configured before launch.

This is an engineering foundation with working portions, not a certified or launch-ready commerce system. No real payment has been collected and no production deployment has been performed.
