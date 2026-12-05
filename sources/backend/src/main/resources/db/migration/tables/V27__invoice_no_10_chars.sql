-- Số hóa đơn bán 10 ký tự, không dấu gạch: HD2612-0001 -> HD26120001.
-- Đổi số của hóa đơn cũ và lý do của phiếu thu/chi đã sinh từ hóa đơn cho khớp.
-- Tạm tắt trigger cập nhật updated_at để không đổi "ngày sửa" của chứng từ cũ.
DO $$
DECLARE
    t text;
    has_trigger boolean;
BEGIN
    FOREACH t IN ARRAY ARRAY['sales.invoices', 'finance.cash_vouchers'] LOOP
        SELECT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = t::regclass AND tgname = 'trg_touch_updated_at') INTO has_trigger;
        IF has_trigger THEN
            EXECUTE format('ALTER TABLE %s DISABLE TRIGGER trg_touch_updated_at', t);
        END IF;
    END LOOP;

    UPDATE sales.invoices
       SET invoice_no = replace(invoice_no, '-', '')
     WHERE invoice_no ~ '^HD[0-9]{4}-[0-9]{4}$';

    UPDATE finance.cash_vouchers
       SET reason = regexp_replace(reason, '(HD[0-9]{4})-([0-9]{4})', '\1\2', 'g')
     WHERE reason ~ 'HD[0-9]{4}-[0-9]{4}';

    FOREACH t IN ARRAY ARRAY['sales.invoices', 'finance.cash_vouchers'] LOOP
        SELECT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = t::regclass AND tgname = 'trg_touch_updated_at') INTO has_trigger;
        IF has_trigger THEN
            EXECUTE format('ALTER TABLE %s ENABLE TRIGGER trg_touch_updated_at', t);
        END IF;
    END LOOP;
END $$;
