-- Giờ giao dịch bắt buộc có.
-- V21 thêm cột transaction_time nhưng không điền cho chứng từ cũ, nên báo cáo theo giờ có mốc "Chưa có giờ".
-- Điền giờ còn trống bằng giờ tạo chứng từ (giờ Việt Nam), rồi đặt NOT NULL.
-- Tạm tắt trigger cập nhật updated_at trong lúc điền để không đổi "ngày sửa" của chứng từ cũ
-- (trên CSDL mới, trigger do R__triggers.sql tạo sau nên có thể chưa có).
DO $$
DECLARE
    t text;
    has_trigger boolean;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'sales.invoices',
        'inventory.receipts',
        'inventory.issues',
        'inventory.transfers',
        'inventory.stocktakes',
        'finance.cash_vouchers'
    ] LOOP
        SELECT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = t::regclass AND tgname = 'trg_touch_updated_at') INTO has_trigger;
        IF has_trigger THEN
            EXECUTE format('ALTER TABLE %s DISABLE TRIGGER trg_touch_updated_at', t);
        END IF;

        EXECUTE format(
            'UPDATE %s SET transaction_time = (created_at AT TIME ZONE ''Asia/Bangkok'')::time(0) WHERE transaction_time IS NULL', t);

        IF has_trigger THEN
            EXECUTE format('ALTER TABLE %s ENABLE TRIGGER trg_touch_updated_at', t);
        END IF;

        EXECUTE format('ALTER TABLE %s ALTER COLUMN transaction_time SET NOT NULL', t);
    END LOOP;
END $$;
