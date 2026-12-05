ALTER TABLE sales.invoices DROP CONSTRAINT ck_invoices_money;
ALTER TABLE sales.invoices ADD CONSTRAINT ck_invoices_money CHECK (
    sell_amount >= 0 AND buy_amount >= 0 AND discount_amount >= 0 AND discount_amount <= sell_amount
    AND wastage_amount >= 0 AND wastage_amount <= buy_amount
    AND transfer_amount >= 0 AND cash_amount >= 0
    AND ((status = 'PENDING' AND transfer_amount = 0 AND cash_amount = 0)
         OR (status = 'SETTLED' AND transfer_amount + cash_amount = abs(net_amount))
         OR status = 'DELETED')
);
