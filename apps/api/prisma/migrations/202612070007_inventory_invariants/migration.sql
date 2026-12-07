ALTER TABLE "Inventory"
  ADD CONSTRAINT "Inventory_quantity_nonnegative_check"
  CHECK ("quantity" >= 0);

ALTER TABLE "Inventory"
  ADD CONSTRAINT "Inventory_reserved_nonnegative_check"
  CHECK ("reserved" >= 0);

ALTER TABLE "Inventory"
  ADD CONSTRAINT "Inventory_reserved_not_above_quantity_check"
  CHECK ("reserved" <= "quantity");

ALTER TABLE "Inventory"
  ADD CONSTRAINT "Inventory_lowStockThreshold_nonnegative_check"
  CHECK ("lowStockThreshold" >= 0);
