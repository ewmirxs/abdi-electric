ALTER TABLE "Order"
  ADD COLUMN "reservationLeaseUntil" TIMESTAMP(3);

CREATE INDEX "Order_status_reservationExpiresAt_reservationLeaseUntil_idx"
  ON "Order"("status", "reservationExpiresAt", "reservationLeaseUntil");
