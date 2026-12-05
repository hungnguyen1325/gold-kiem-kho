-- =====================================================================
-- V12 nhóm dùng chung: nhóm kho, nhóm hàng, nhóm khách hàng, nhóm nhà cung cấp không còn thuộc chi nhánh.
--   Chỉ dữ liệu (kho, hàng, khách hàng, nhà cung cấp) thuộc riêng từng chi nhánh.
--   Bỏ branch_id của các bảng nhóm; mã nhóm duy nhất toàn hệ thống; khóa ngoại tới nhóm chỉ còn (group_id).
-- =====================================================================

-- ----- inventory.warehouse_groups -----
ALTER TABLE inventory.warehouses DROP CONSTRAINT IF EXISTS fk_warehouses_group;
DROP INDEX IF EXISTS inventory.uq_warehouse_groups_code;
ALTER TABLE inventory.warehouse_groups DROP CONSTRAINT IF EXISTS uq_warehouse_groups_branch_id;
ALTER TABLE inventory.warehouse_groups DROP COLUMN IF EXISTS branch_id;  -- kéo theo fk_warehouse_groups_branch
CREATE UNIQUE INDEX IF NOT EXISTS uq_warehouse_groups_code ON inventory.warehouse_groups (code) WHERE deleted_at IS NULL;
ALTER TABLE inventory.warehouses
    ADD CONSTRAINT fk_warehouses_group FOREIGN KEY (group_id) REFERENCES inventory.warehouse_groups(id) ON DELETE RESTRICT;

-- ----- catalog.product_groups (cây nhiều cấp) -----
ALTER TABLE catalog.products DROP CONSTRAINT IF EXISTS fk_products_group;
ALTER TABLE catalog.product_groups DROP CONSTRAINT IF EXISTS fk_product_groups_parent;
DROP INDEX IF EXISTS catalog.uq_product_groups_code;
DROP INDEX IF EXISTS catalog.ix_product_groups_parent;
ALTER TABLE catalog.product_groups DROP CONSTRAINT IF EXISTS uq_product_groups_branch_id;
ALTER TABLE catalog.product_groups DROP COLUMN IF EXISTS branch_id;  -- kéo theo fk_product_groups_branch
CREATE UNIQUE INDEX IF NOT EXISTS uq_product_groups_code ON catalog.product_groups (code) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_product_groups_parent ON catalog.product_groups (parent_id);
ALTER TABLE catalog.product_groups
    ADD CONSTRAINT fk_product_groups_parent FOREIGN KEY (parent_id) REFERENCES catalog.product_groups(id) ON DELETE RESTRICT;
ALTER TABLE catalog.products
    ADD CONSTRAINT fk_products_group FOREIGN KEY (group_id) REFERENCES catalog.product_groups(id) ON DELETE RESTRICT;

-- ----- partner.customer_groups -----
ALTER TABLE partner.customers DROP CONSTRAINT IF EXISTS fk_customers_group;
DROP INDEX IF EXISTS partner.uq_customer_groups_code;
ALTER TABLE partner.customer_groups DROP CONSTRAINT IF EXISTS uq_customer_groups_branch_id;
ALTER TABLE partner.customer_groups DROP COLUMN IF EXISTS branch_id;  -- kéo theo fk_customer_groups_branch
CREATE UNIQUE INDEX IF NOT EXISTS uq_customer_groups_code ON partner.customer_groups (code) WHERE deleted_at IS NULL;
ALTER TABLE partner.customers
    ADD CONSTRAINT fk_customers_group FOREIGN KEY (group_id) REFERENCES partner.customer_groups(id) ON DELETE RESTRICT;

-- ----- partner.supplier_groups -----
ALTER TABLE partner.suppliers DROP CONSTRAINT IF EXISTS fk_suppliers_group;
DROP INDEX IF EXISTS partner.uq_supplier_groups_code;
ALTER TABLE partner.supplier_groups DROP CONSTRAINT IF EXISTS uq_supplier_groups_branch_id;
ALTER TABLE partner.supplier_groups DROP COLUMN IF EXISTS branch_id;  -- kéo theo fk_supplier_groups_branch
CREATE UNIQUE INDEX IF NOT EXISTS uq_supplier_groups_code ON partner.supplier_groups (code) WHERE deleted_at IS NULL;
ALTER TABLE partner.suppliers
    ADD CONSTRAINT fk_suppliers_group FOREIGN KEY (group_id) REFERENCES partner.supplier_groups(id) ON DELETE RESTRICT;
