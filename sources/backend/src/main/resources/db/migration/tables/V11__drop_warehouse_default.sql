-- =====================================================================
-- V11 inventory: bỏ khái niệm kho mặc định của chi nhánh (cột is_default và index một-kho-mặc-định).
-- =====================================================================

DROP INDEX IF EXISTS inventory.uq_warehouses_default;
ALTER TABLE inventory.warehouses DROP COLUMN IF EXISTS is_default;
