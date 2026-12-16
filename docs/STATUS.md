# Engineering delivery status

Last updated: 2026-12-09

## Implemented in this repository

- Next.js storefront shell with catalog listing/detail rendering, product metadata, Open Graph, product JSON-LD, robots and dynamic sitemap.
- Persian is the default document language and the storefront uses RTL direction; account and cart pages are connected to authentication, cart, wishlist, address book, checkout preview and read-only order APIs.
- Homepage category cards link to filtered catalog views backed by the API category-slug filter.
- Authenticated and guest cart APIs with persistent carts, add/update/remove/clear operations, quantity validation and calculated currency subtotals. Guest carts use a 30-day HttpOnly cookie with only a SHA-256 token hash stored server-side; guest lines merge transactionally into the customer cart after login or registration. Cart lines do not reserve inventory.
- Storefront account UI with login, registration, profile, logout, editable customer address book, wishlist, read-only order history and customer-scoped order detail pages. Addresses attached to existing orders are protected from detail changes and deletion.
- Storefront cart UI supports guests and signed-in customers, quantity changes, remove/clear actions, per-currency subtotals, advisory stock warnings and product-detail add-to-cart.
- Checkout preview validates address ownership, published variants, current prices, available inventory, single-currency carts and product shipping weight. The transactional order-placement endpoint revalidates the cart under customer/cart locks, snapshots address and line items, reserves all SKUs atomically, records an idempotency fingerprint/payment attempt and clears the cart in the same transaction. It remains disabled by five explicit feature gates until signed webhooks, durable expiry, currency and tax policy approval and real providers are configured.
- NestJS REST API bootstrap, version prefix, Swagger, DTO validation, Helmet, normalized CORS origins and global throttling.
- Health endpoints distinguish process liveness from PostgreSQL readiness.
- Customer registration/login API using Argon2id; opaque refresh sessions stored as SHA-256 hashes; refresh rotation, logout, active-profile endpoint and bearer-token guard.
- Role/permission relational models and reusable role guard primitives.
- PostgreSQL Prisma 7 schema and ordered SQL migration history covering 28 models; runtime clients use the PostgreSQL driver adapter and database URL is centralized in `prisma.config.ts`.
- New product variants default to the same `IRT` convention used by the admin product form and API; ISO currencies are formatted using currency-specific minor-unit precision, and non-ISO currencies are omitted from product price JSON-LD.
- Seed creates base CUSTOMER/ADMIN roles, ABDI ELECTRIC brand and seven electrical-product categories without fake demo inventory; the old demo product is retired to DRAFT without deleting historical references.
- PostgreSQL inventory constraints now enforce non-negative on-hand stock, non-negative reserved stock, reserved stock not exceeding on-hand stock, and a non-negative low-stock threshold at the database boundary.
- Atomic inventory reserve/release/commit operations with transactionally recorded inventory movements. Reservation lifecycle operations are serialized per SKU and use unique idempotency keys to prevent duplicate reserve/release/commit effects.
- Public catalog responses expose only calculated available stock, not raw inventory quantity, reserved quantity or low-stock thresholds.
- Integer-minor-unit money helpers and validation tests.
- Payment and shipping adapter contracts; unconfigured providers fail closed. Signed raw-body webhook verification, provider event deduplication, transactional payment success/failure/refund handling and late-success manual-review routing are implemented behind the unconfigured provider boundary.
- A durable reservation expiry worker claims expired orders using a database lease, reconciles and cancels remote payment intents before releasing stock, preserves reservations when provider state is ambiguous, and recovers after worker/process restarts.
- Development and production Compose definitions, app Dockerfiles, unprivileged Node runtime users, API/storefront/Nginx health checks, Nginx reverse-proxy configuration and operational docs.
- Production Compose has separate one-time `migrate` and `seed` profiles. The seed refuses to silently promote an existing customer account; resetting an existing administrator password revokes its active sessions.
- Admin order detail endpoint and expandable dashboard view expose line items, delivery address and financial breakdown on demand, while continuing to omit provider references and raw payment events.
- Role-protected admin order queue with status filtering, bounded recent-order list, totals and item counts, plus safe payment/shipment summaries. Admin fulfillment transitions are now audited and constrained to PAID → PROCESSING → SHIPPED → DELIVERED; SHIPPED requires carrier, tracking number and an HTTPS tracking URL. Payment-review orders remain blocked from fulfillment pending manual resolution.
- Admin catalog UI and role-protected product/inventory APIs support product creation, draft/publish workflow, stock adjustments, inventory movements and audit logging.

- Order lifecycle implementation and test/release requirements are documented in `docs/ORDER_LIFECYCLE.md` and `docs/TESTING_AND_RELEASE.md`. Playwright now runs seven Chromium browser tests covering homepage, catalog, account, cart, mobile RTL, customer registration/logout and the guest checkout access gate; guest-cart mutation/merge, authenticated order creation, payment sandbox and admin browser journeys remain outstanding.

## Verification

- CodeQL security-extended analysis for JavaScript/TypeScript completed successfully on PR #29 and uploaded SARIF results; scheduled and pull-request analysis is now configured. This confirms the scanner ran, not that all findings have been triaged or remediated.
- GitHub Actions CI run `48284839685` on commit `92ba9995d970aa728276c1edd8b74af29450a08e` completed successfully: `npm audit --audit-level=moderate`, Prisma 7 client generation, PostgreSQL 17 migrations, seed, 35 repository tests, API/storefront TypeScript checks and production builds, production Compose validation, both Docker image builds, API startup and PostgreSQL-backed API integration tests all passed.
- The integration suite exercises concurrent duplicate registration, guest-cart merge and cart increments, catalog publication, concurrent default-address changes, checkout fail-closed behavior, webhook success/failure/refund/replay and early-arrival reconciliation, late-success review, reservation expiry with competing workers and provider-state reconciliation, admin fulfillment transition/audit/tracking validation, wishlist, RBAC and inventory atomicity/idempotency/concurrency.
- A generated npm workspace `package-lock.json` is committed. CI and both production Docker builds use `npm ci` against this lockfile. PR #17, #18, #20, #21 and #22 CI runs passed their respective installation, migration, test, type-check, build, Compose, Docker and PostgreSQL integration gates.

## Not verified / still required

- Full browser-level customer/admin/payment Playwright journeys, accessibility checks and real-device/browser testing remain outstanding; the seven-test storefront/auth smoke suite is implemented and runs in CI.
- Order placement is implemented but disabled by default. All five environment flags — `CHECKOUT_ORDER_PLACEMENT_ENABLED`, `PAYMENT_WEBHOOKS_ENABLED`, `ORDER_RESERVATION_EXPIRY_ENABLED`, `CURRENCY_POLICY_APPROVED` and `TAX_POLICY_APPROVED` — must be explicitly enabled; the currency and tax policies must be approved; and real payment/shipping adapters must replace the unconfigured providers. Failed payment attempts currently require a new order workflow; same-order payment retry is not implemented. No real provider is currently configured and no payment has been collected.
- Shipping provider adapters, shipment creation and live tracking are not configured.
- Password reset, email verification and reviews UI remain outstanding.
- Complete English locale routes and translation coverage are outstanding; RTL behavior, currency/tax/shipping locale policies need review.
- The current dependency tree passes `npm audit --audit-level=moderate`. DAST, independent threat modeling/review, accessibility, load tests and Core Web Vitals against staging remain outstanding; CodeQL is now automated, but findings still require triage.
- Production DNS, TLS, secrets, monitoring, alerting, backups, restore drills and external provider credentials must be configured before launch.

This is an engineering foundation with working portions, not a certified or launch-ready commerce system. No real payment has been collected and no production deployment has been performed.
