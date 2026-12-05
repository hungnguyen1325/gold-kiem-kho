ALTER TABLE sales.invoices ADD COLUMN transaction_time time(0);
ALTER TABLE inventory.receipts ADD COLUMN transaction_time time(0);
ALTER TABLE inventory.issues ADD COLUMN transaction_time time(0);
ALTER TABLE inventory.transfers ADD COLUMN transaction_time time(0);
ALTER TABLE inventory.stocktakes ADD COLUMN transaction_time time(0);
ALTER TABLE finance.cash_vouchers ADD COLUMN transaction_time time(0);
