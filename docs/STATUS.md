# Engineering delivery status

Last updated: 2026-12-07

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
- PostgreSQL Prisma schema and ordered SQL migration history covering 27 models.
- Seed creates base CUSTOMER/ADMIN roles, ABDI ELECTRIC brand and seven electrical-product categories without fake demo inventory; the old demo product is retired to DRAFT without deleting historical references.
- PostgreSQL inventory constraints now enforce non-negative on-hand stock, non-negative reserved stock, reserved stock not exceeding on-hand stock, and a non-negative low-stock threshold at the database boundary.
- Atomic inventory reserve/release/commit operations with transactionally recorded inventory movements. Reservation lifecycle operations are serialized per SKU and use unique idempotency keys to prevent duplicate reserve/release/commit effects.
- Public catalog responses expose only calculated available stock, not raw inventory quantity, reserved quantity or low-stock thresholds.
- Integer-minor-unit money helpers and validation tests.
- Payment and shipping adapter contracts; unconfigured providers fail closed.
- Development and production Compose definitions, app Dockerfiles, Nginx reverse-proxy configuration and operational docs.
- Admin order detail endpoint and expandable dashboard view expose line items, delivery address and financial breakdown on demand, while continuing to omit provider references and raw payment events.
- Role-protected admin order queue with status filtering, a bounded recent-order list, totals and item counts, plus safe payment/shipment summaries; provider references and raw webhook payloads are excluded. The surface is intentionally read-only until transactional order/payment/shipping workflows are complete.
- Admin catalog UI and role-protected product/inventory APIs support product creation, draft/publish workflow, stock adjustments, inventory movements and audit logging.

## Verification

- GitHub Actions CI for merged commit `d47b87a31f6c73cf2af67242d1063ce706b395bd` completed successfully (run #46): dependency installation, Prisma Client generation, database migrations, catalog seed, repository tests and API/storefront production builds all passed.
- Earlier repository checks include shared TypeScript compilation, business-rule tests, TypeScript/TSX syntax checks, JSON configuration, Compose YAML and deployment-artifact checks.

## Not verified / still required

- Live API integration tests and browser-level Playwright E2E tests have not yet been implemented or run.
- Checkout does not create orders; payment collection, signed webhook handling, reconciliation, refunds and failure recovery are not implemented.
- Shipping provider adapters, shipment creation and live tracking are not configured.
- Password reset, email verification and reviews UI remain outstanding.
- Complete English locale routes and translation coverage are outstanding; RTL behavior, currency/tax/shipping locale policies need review.
- Full dependency/security audits, accessibility checks, load tests and Core Web Vitals against staging remain outstanding.
- Production DNS, TLS, secrets, monitoring, alerting, backups, restore drills and external provider credentials must be configured before launch.

This is an engineering foundation with working portions, not a certified or launch-ready commerce system. No real payment has been collected and no production deployment has been performed.
