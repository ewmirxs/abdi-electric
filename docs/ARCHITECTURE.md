# Architecture

## Boundaries
The Next.js application is a presentation layer. All commerce rules, authorization, prices, inventory reservations, order transitions and payment state changes belong to the NestJS API. PostgreSQL is authoritative. Redis is present only as optional local infrastructure; it is not connected to the runtime path or required in the production Compose stack.

## Domains
Identity & access, catalog, taxonomy, pricing, inventory, cart, checkout, orders, payments, shipping, promotions, reviews, customer accounts, content, reporting and audit.

## Money and inventory invariants
Money is stored as integer minor units with a currency code. The current store default is `IRT` (Toman code, not ISO-4217) and retains the existing two-fractional-digit convention; ISO currencies use their currency-specific precision. Confirm the accounting unit (IRT/Toman versus IRR/Rial) before live payments. Inventory reserve/release/commit operations are transactional, serialized per SKU and idempotent. An expiring reservation record/worker, immutable order-address snapshot, order creation and payment webhook processing are not implemented yet; they are launch prerequisites.

## Deployment
Run web and API as separate containers behind TLS-terminating ingress. Keep PostgreSQL private, enable automated encrypted backups and point-in-time recovery, and use a managed Redis deployment when background workloads are enabled. Inject secrets through the deployment platform, never into source control.
