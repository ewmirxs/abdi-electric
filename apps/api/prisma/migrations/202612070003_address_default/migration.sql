-- A customer may have at most one default address.
CREATE UNIQUE INDEX "Address_single_default_per_user_key"
  ON "Address"("userId")
  WHERE "isDefault" = TRUE;
