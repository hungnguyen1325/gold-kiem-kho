-- =====================================================================
-- V15 tiền vốn không làm tròn: tiền vốn = giá mua (đ/chỉ) × trọng lượng vàng + công gốc + đá gốc.
--   Giá (2 số lẻ) × trọng lượng (4 số lẻ) cần 6 số lẻ: tiền vốn, tổng tiền phiếu nhập và tiền đã trả
--   (trả đủ = đúng tổng phiếu) đổi sang NUMERIC(24, 6).
-- =====================================================================
ALTER TABLE catalog.products ALTER COLUMN capital_cost TYPE NUMERIC(24, 6);
ALTER TABLE inventory.receipt_lines ALTER COLUMN capital_cost TYPE NUMERIC(24, 6);
ALTER TABLE inventory.receipts
    ALTER COLUMN total_cost TYPE NUMERIC(24, 6),
    ALTER COLUMN cash_paid_cost TYPE NUMERIC(24, 6),
    ALTER COLUMN transfer_paid_cost TYPE NUMERIC(24, 6);
