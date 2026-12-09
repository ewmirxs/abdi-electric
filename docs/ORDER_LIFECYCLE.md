# Order lifecycle implementation design

Status: design baseline; not implemented. This document defines the invariants required before enabling real checkout.

## Goals

- Create each order at most once for a client checkout request.
- Never oversell stock under concurrent checkout attempts.
- Preserve the exact delivery address and item/pricing details accepted at checkout.
- Release unpaid inventory reservations automatically and idempotently.
- Treat payment-provider callbacks as untrusted, replayable, and potentially out of order.
- Keep provider network calls outside database transactions.

## Data model changes

1. Add an immutable delivery-address snapshot to `Order` (recipient, phone, address lines, city, region, postal code, country code). Keep the existing `shippingAddressId` only as an optional historical reference; order rendering must use the snapshot.
2. Add `idempotencyKey` to `Order`, unique per customer (or globally unique if the key is generated with sufficient entropy). Store a request fingerprint so reusing a key with a different cart/address is rejected.
3. Add reservation records linked to order and inventory, with quantity, status, expiry timestamp, and unique idempotency key. Index pending reservations by expiry.
4. Add a unique provider event identifier to persisted payment webhook events. Do not use raw provider payloads as the only deduplication key.
5. Snapshot product title, SKU, quantity, unit price, currency and line total in `OrderItem`; do not rely on live variant/product rows for historical invoices.

## Checkout transaction

1. Authenticate the customer and validate ownership of the selected address.
2. Load the current cart and revalidate published/active variants, integer prices, currency consistency, quantities, and stock.
3. Begin a database transaction. Use conditional inventory updates (for each SKU, update only when `quantity - reserved >= requestedQuantity`) or row locks; do not rely on a prior read alone.
4. Insert the order with immutable address and item snapshots, insert reservation records, increment inventory reserved quantities, and persist the idempotency record in the same transaction.
5. If any SKU fails its conditional update, roll back the entire transaction. A retry with the same idempotency key and same request returns the original order; a changed request is a conflict.
6. Commit before contacting payment or shipping providers.

## Payment initiation and callbacks

- Create a durable payment-attempt record and an outbox/job in the same transaction as the order state transition.
- A worker calls the provider using a stable provider idempotency key. Persist the provider reference and sanitized response.
- Verify webhook signature against the raw request body and configured secret before parsing business fields.
- Persist each provider event once using a unique provider event ID. Process event and order/payment transition in one transaction.
- Enforce legal state transitions; never downgrade a paid order because a late failure callback arrives.
- On confirmed payment, convert the reservation into a sale exactly once and mark the order paid.
- Reconciliation must compare local attempts with provider status; webhook delivery alone is not sufficient.

## Reservation expiry

- Run a repeatable worker that selects expired pending reservations in bounded batches.
- Claim work safely using row locks with `SKIP LOCKED` or an equivalent lease.
- Release reserved stock and write the inventory movement in the same transaction; unique idempotency keys make retries safe.
- Recheck payment state before release. A reservation with a confirmed successful payment must not be released.
- Record expiry/release reason and timestamps for support and audit.

## State machine

- Order: `PENDING` -> `PAYMENT_PENDING` -> `PAID` -> `PROCESSING` -> `SHIPPED` -> `DELIVERED`.
- Cancellation/refund are explicit transitions with permission checks and corresponding stock/payment effects.
- Payment: `INITIATED` -> `REQUIRES_ACTION` -> `SUCCEEDED` or `FAILED`; refund is a separate operation.
- Reject unsupported transitions at the service boundary and record actor, reason, and correlation ID in the audit log.

## Required verification before enabling checkout

- Concurrent requests for the same idempotency key create one order.
- Concurrent different customers competing for the last units cannot oversell.
- Any failed line reservation rolls back all order, reservation, and inventory writes.
- Expiry worker can run repeatedly and concurrently without double release.
- Payment webhook duplicates, invalid signatures, late failures, and out-of-order events are safe.
- Address and item snapshots remain unchanged after customer edits product/address data.
- API integration tests run against PostgreSQL; Playwright covers the customer checkout and admin fulfillment journeys.
- A staging payment provider test and restore drill pass before production activation.

## Explicit non-goals for the first implementation

- Do not introduce microservices or a distributed transaction coordinator.
- Do not call payment/shipping providers inside a Prisma transaction.
- Do not enable order creation while the configured payment provider is still the fail-closed placeholder.
- Do not treat an in-memory timer as the reservation-expiry mechanism; expiry must be durable and recover after restarts.
