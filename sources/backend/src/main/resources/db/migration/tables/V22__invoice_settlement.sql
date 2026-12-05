-- Preserve already-posted historical invoices; only new invoices start pending.
ALTER TABLE sales.invoices ADD COLUMN status varchar(16) NOT NULL DEFAULT 'SETTLED';
UPDATE sales.invoices SET status = 'DELETED' WHERE deleted_at IS NOT NULL;
ALTER TABLE sales.invoices ALTER COLUMN status SET DEFAULT 'PENDING';
ALTER TABLE sales.invoices ADD CONSTRAINT ck_invoice_status CHECK (status IN ('PENDING', 'SETTLED', 'DELETED'));
ALTER TABLE sales.invoices ADD COLUMN settled_at timestamptz;
ALTER TABLE sales.invoices ADD COLUMN settlement_method_id bigint REFERENCES finance.payment_methods(id);
ALTER TABLE finance.cash_vouchers ADD COLUMN invoice_uuid uuid REFERENCES sales.invoices(uuid);
CREATE UNIQUE INDEX uq_voucher_invoice ON finance.cash_vouchers(invoice_uuid) WHERE invoice_uuid IS NOT NULL;
