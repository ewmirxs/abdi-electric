ALTER TABLE "Order"
  ADD COLUMN "shippingAddressSnapshot" JSONB,
  ADD COLUMN "idempotencyKey" TEXT,
  ADD COLUMN "reservationExpiresAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Order_idempotencyKey_key"
  ON "Order"("idempotencyKey");

CREATE INDEX "Order_status_reservationExpiresAt_idx"
  ON "Order"("status", "reservationExpiresAt");
