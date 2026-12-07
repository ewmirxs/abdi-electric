ALTER TABLE "InventoryMovement" ADD COLUMN "idempotencyKey" TEXT;

UPDATE "InventoryMovement"
SET "idempotencyKey" = 'legacy:' || "id"
WHERE "idempotencyKey" IS NULL;

ALTER TABLE "InventoryMovement" ALTER COLUMN "idempotencyKey" SET NOT NULL;

CREATE UNIQUE INDEX "InventoryMovement_idempotencyKey_key"
ON "InventoryMovement"("idempotencyKey");
