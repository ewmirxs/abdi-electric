# Architecture

## Boundaries
The Next.js application is a presentation layer. All commerce rules, authorization, prices, inventory reservations, order transitions and payment state changes belong to the NestJS API. PostgreSQL is authoritative; Redis is an optional cache/queue and never the source of truth for orders or stock.

## Domains
Identity & access, catalog, taxonomy, pricing, inventory, cart, checkout, orders, payments, shipping, promotions, reviews, customer accounts, content, reporting and audit.

## Money and inventory invariants
Money is stored as integer minor units plus ISO currency. Order items snapshot SKU, title, unit price and tax at purchase time. Inventory reservations use a conditional SQL update inside a database transaction, so concurrent checkouts cannot oversell stock. Reservation, release and sale movements are recorded transactionally. Payment success is only recorded after provider signature verification and idempotent webhook processing.

## Deployment
Run web and API as separate containers behind TLS-terminating ingress. Keep PostgreSQL private, enable automated encrypted backups and point-in-time recovery, and use a managed Redis deployment when background workloads are enabled. Inject secrets through the deployment platform, never into source control.
