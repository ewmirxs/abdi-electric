# Testing and release gates

This checklist is a release contract, not a claim that the checks have already run. Record the CI run, environment, date, and evidence for each gate before marking it complete.

## 1. Pull-request gates

- Install from the committed lockfile with `npm ci`; fail if the lockfile is missing or out of sync.
- Run dependency audit and record accepted exceptions with owner and expiry.
- Generate Prisma Client, validate the schema, and apply all migrations to a fresh PostgreSQL database.
- Run unit tests, API integration tests, TypeScript checks, lint, and production builds.
- Validate both production Docker images and Compose configuration.
- Run secret scanning, dependency review, and static analysis.
- Publish test reports and retain failure logs as CI artifacts.

## 2. API and database integration matrix

### Identity and authorization
- Anonymous requests cannot read or mutate customer resources.
- A customer cannot access another customer's cart, addresses, orders, wishlist, or sessions.
- Admin endpoints reject customer tokens; permission checks are enforced server-side, not only in the UI.
- Refresh rotation, replay, logout, expiry, suspended users, and concurrent refresh requests are covered.

### Catalog and pricing
- Draft/unpublished products and inactive variants are never exposed to public endpoints.
- Prices, currency, quantities, discounts, tax, and shipping totals use integer minor units and reject overflow.
- Product and address edits after purchase do not alter historical order snapshots.
- Currency formatting and payment amount conversion are tested for the chosen IRT/IRR policy.

### Inventory and checkout
- Concurrent checkouts cannot oversell the final available units.
- Checkout idempotency keys create no duplicate orders; key reuse with a different request is rejected.
- Multi-line reservation failure rolls back the complete order and every stock mutation.
- Expiry release is safe under worker restarts, retries, and concurrent workers.
- A confirmed payment cannot be invalidated by a late failure callback or reservation expiry.
- Cart mutation after checkout begins cannot change the persisted order snapshot.

### Payments and webhooks
- Invalid signatures, malformed bodies, unknown events, duplicate events, and out-of-order events are rejected or safely ignored.
- Provider event IDs and payment attempts are uniquely persisted.
- Provider calls happen outside database transactions and use stable idempotency keys.
- Reconciliation detects missing callbacks and mismatched amounts/currencies.
- Refund, partial failure, timeout, and provider outage paths are covered.

### Shipping and fulfillment
- Shipping quotes are bound to the exact address, package weight, currency, and cart/order snapshot.
- Invalid, duplicated, expired, or tampered service codes cannot be used to place an order.
- Tracking URLs are validated before rendering as links.
- Shipment creation, cancellation, tracking updates, and delivery transitions are auditable.

## 3. Browser E2E journeys (Playwright)

Run against an isolated PostgreSQL-backed test environment with deterministic fixtures. The seven-test CI suite currently verifies homepage branding/RTL, catalog navigation, account entry, cart rendering, mobile header accessibility, real customer registration/account/logout and the guest checkout authentication gate. The numbered journeys below describe the remaining end-to-end coverage, including guest-cart mutation/merge, authenticated checkout/order creation, payment sandbox and admin fulfillment.

1. Guest: browse catalog, add item, update quantity, remove item, register, and verify guest-cart merge.
2. Customer: login, manage addresses, wishlist, and review order history.
3. Checkout: preview an in-stock cart, reject an out-of-stock cart, submit once, refresh/retry with the same idempotency key, and verify one order only.
4. Payment: exercise sandbox success, failure, cancellation, delayed callback, duplicate callback, and return-to-store flows.
5. Admin: unauthorized access is denied; admin can filter orders, inspect immutable details, advance only legal fulfillment transitions, and see audit history.
6. Responsive/accessibility: keyboard-only navigation, focus visibility, labels, error announcements, contrast, RTL layout, mobile viewport, and English LTR once locale routes are implemented.

## 4. Staging and operational gates

- Use separate staging credentials and provider sandbox accounts; never reuse production secrets.
- Apply migrations through a release job and verify rollback/forward-fix procedures.
- Verify HTTPS, secure cookies, CORS allowlist, rate limiting, shared rate-limit storage for multiple API instances, and webhook signature configuration.
- Configure structured redacted logs, request correlation IDs, metrics, alerting, and dashboards.
- Test database backup restoration into an isolated environment and record recovery time and data-loss window.
- Run load tests for catalog, cart, checkout, webhook bursts, and admin order queries.
- Verify graceful shutdown, worker restart recovery, queue retry/dead-letter behavior, and database connection limits.
- Perform threat modeling, SAST, DAST, dependency review, and an independent penetration test before launch.

## 5. Go-live approval

Do not enable real checkout until all of the following are evidenced:

- [ ] Product owner has approved the currency unit, tax calculation policy and tax/price display policy; all five checkout gates are explicitly configured.
- [ ] Order creation, immutable snapshots, idempotency, and expiring stock reservations pass concurrency tests.
- [ ] A real provider adapter passes sandbox and reconciliation tests.
- [ ] Shipping/fulfillment policy and provider behavior are tested, or a documented manual fulfillment flow is approved.
- [ ] Admin permissions, audit history, cancellation, refund, and customer support workflows are complete.
- [ ] Playwright critical journeys and accessibility checks pass.
- [ ] Backup restore, monitoring, alerting, incident response, and rollback have been rehearsed.
- [ ] Production secrets, DNS, TLS, privacy/terms/returns policies, and operational ownership are approved.

No check in this document should be marked complete solely because the code compiles.
