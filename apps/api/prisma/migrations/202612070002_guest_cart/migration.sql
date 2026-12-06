CREATE TABLE "GuestCart" (
  "id" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GuestCart_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GuestCartItem" (
  "id" TEXT NOT NULL,
  "cartId" TEXT NOT NULL,
  "variantId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GuestCartItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GuestCartItem_quantity_check" CHECK ("quantity" >= 1 AND "quantity" <= 99)
);

CREATE UNIQUE INDEX "GuestCart_tokenHash_key" ON "GuestCart"("tokenHash");
CREATE INDEX "GuestCart_expiresAt_idx" ON "GuestCart"("expiresAt");
CREATE UNIQUE INDEX "GuestCartItem_cartId_variantId_key" ON "GuestCartItem"("cartId", "variantId");
CREATE INDEX "GuestCartItem_variantId_idx" ON "GuestCartItem"("variantId");

ALTER TABLE "GuestCartItem" ADD CONSTRAINT "GuestCartItem_cartId_fkey"
  FOREIGN KEY ("cartId") REFERENCES "GuestCart"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GuestCartItem" ADD CONSTRAINT "GuestCartItem_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
