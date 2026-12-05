-- Xóa phiếu thu/chi của hóa đơn thì hóa đơn trở về treo và có thể thu chi lại:
-- mỗi hóa đơn chỉ có một phiếu CHƯA XÓA; phiếu đã xóa mềm giữ lại làm lịch sử.
DROP INDEX IF EXISTS finance.uq_voucher_invoice;
CREATE UNIQUE INDEX uq_voucher_invoice ON finance.cash_vouchers (invoice_uuid)
    WHERE invoice_uuid IS NOT NULL AND deleted_at IS NULL;
