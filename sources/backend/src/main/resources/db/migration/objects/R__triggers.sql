-- =====================================================================
-- Hàm trigger và trigger cho các bảng ở tables/. Chạy sau các migration V (Flyway tự sắp).
-- Migration lặp lại: Flyway chạy lại file này mỗi khi nội dung đổi (CREATE OR REPLACE).
-- Đặt tên: hàm fn_<việc làm>, trigger trg_<việc làm>.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tự cập nhật updated_at mỗi khi sửa một dòng.
-- Gắn vào mọi bảng có cột updated_at (thêm bảng mới vào danh sách dưới đây).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION common.fn_touch_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'auth.accounts', 'auth.account_profiles', 'media.images', 'organization.branches', 'organization.branch_groups',
        'inventory.warehouse_groups', 'inventory.warehouses', 'inventory.receipts',
        'inventory.issues', 'inventory.transfers', 'inventory.stocktakes',
        'catalog.units', 'catalog.gold_types', 'catalog.product_groups', 'catalog.products',
        'partner.customer_groups', 'partner.customers', 'partner.supplier_groups', 'partner.suppliers',
        'finance.accounts', 'finance.posting_rules', 'finance.payment_methods', 'finance.cash_vouchers', 'finance.shift_closings',
        'sales.invoices'
    ] LOOP
        EXECUTE format(
            'CREATE OR REPLACE TRIGGER trg_touch_updated_at BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION common.fn_touch_updated_at()',
            t);
    END LOOP;
END $$;
