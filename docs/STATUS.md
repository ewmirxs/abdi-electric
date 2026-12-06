# Engineering delivery status

Last updated: 2026-12-07

## Implemented in this repository

- Next.js storefront shell with catalog listing/detail rendering, product metadata, Open Graph, product JSON-LD, robots and dynamic sitemap.
- Persian is the default document language and the storefront uses RTL direction; account and cart pages are connected to the authentication and cart APIs.
- Homepage category cards now link to filtered catalog views backed by the API category-slug filter.
- Authenticated and guest cart APIs with persistent carts, add/update/remove/clear operations, quantity validation and calculated currency subtotals. Guest carts use a 30-day HttpOnly cookie with only a SHA-256 token hash stored server-side; guest lines merge transactionally into the customer cart after login or registration. Cart lines do not reserve inventory.
- Storefront account UI with login, registration, profile, logout, customer address book, wishlist and read-only order history. Addresses can be created, listed, deleted and marked as default. Address details attached to existing orders are immutable to preserve order history.
- Storefront cart UI supports guests and signed-in customers, quantity changes, remove/clear actions, per-currency subtotals, advisory stock warnings and product-detail add-to-cart.
- NestJS REST API bootstrap, version prefix, Swagger, DTO validation, Helmet, normalized CORS origins and global throttling.
- Health endpoints distinguish process liveness from PostgreSQL readiness.
- Customer registration/login API using Argon2id; opaque refresh sessions stored as SHA-256 hashes; refresh rotation, logout, active-profile endpoint and bearer-token guard.
- Refresh-cookie naming and JWT header validation are aligned with the ABDI ELECTRIC application.
- Role/permission relational models and reusable role guard primitives.
- PostgreSQL Prisma schema and ordered SQL migration history covering 27 models.
- Seed creates base CUSTOMER/ADMIN roles, ABDI ELECTRIC brand and seven electrical-product categories without fake demo inventory; the old demo product is retired to DRAFT without deleting historical references.
- Atomic inventory reserve/release/commit operations with transactionally recorded inventory movements.
- Public catalog responses expose only calculated available stock, not raw inventory quantity, reserved quantity or low-stock thresholds.
- Integer-minor-unit money helpers and validation tests.
- Payment and shipping adapter contracts; unconfigured payment adapter fails closed.
- Development and production Compose definitions, app Dockerfiles, Nginx reverse-proxy configuration and operational docs.

## Verification performed in this environment

- GitHub changes are committed to feature branches and re-fetched from GitHub. The prior foundation revision passed the GitHub Actions install, migration, test and build workflow.
- Existing repository checks previously recorded: shared TypeScript package compile, 3 shared business-rule tests, TypeScript/TSX syntax transpilation, JSON configuration, Compose YAML and deployment-artifact checks, and 27-model migration consistency check.

## Not verified / blocked

- The guest-cart API, cookie lifecycle, guest-to-account merge and storefront guest-cart changes are awaiting CI and browser-level verification.
- Full `npm install` previously timed out because the npm registry could not be reached. Offline installation also failed because dependencies were not cached.
- Consequently, NestJS/Next.js production builds, Prisma Client generation, migration execution, API integration tests, browser E2E tests and Lighthouse checks have not been run.
- Docker, PostgreSQL and Redis were not available in the earlier execution environment, so containers, database migrations, seed execution and runtime behavior could not be exercised there.

## Remaining before production

- Implement checkout, order creation, order history and order tracking.
- Implement and test real payment provider, signed webhook verification, reconciliation, refunds and failure handling.
- Implement shipping quotes, shipment creation and tracking integrations.
- Complete admin dashboard and protected CRUD/reporting APIs with permission enforcement and audit trails.
- Admin catalog UI and role-protected product/inventory APIs are implemented. Administrator bootstrap uses optional ADMIN_EMAIL/ADMIN_PASSWORD environment variables. New product variants record shipping weight in grams.
- Checkout preview validates address ownership, published variants, live prices, available inventory, single-currency carts and product shipping weight. Shipping quotes require a configured provider; order creation/payment remain disabled until provider integration is selected.
- Finish password reset, email verification and reviews APIs/UI. Order history remains read-only until order creation is enabled.
- Add complete English locale routes and translation coverage; review RTL behavior, currency/tax/shipping locale policies.
- Add integration tests, auth abuse tests, inventory concurrency tests and Playwright E2E coverage.
- Run full dependency/security audits, accessibility checks, load tests and Core Web Vitals against staging.
- Configure production DNS, TLS, secrets, monitoring, alerting, backups, restore drills and external provider credentials.

This is an engineering foundation with working portions, not a certified or launch-ready commerce system. No real payment has been collected and no production deployment has been performed.
