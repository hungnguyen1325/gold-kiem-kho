-- =====================================================================
-- V16 sales: hóa đơn mua bán tại quầy.
--   invoices       đầu hóa đơn: số (HD<yyMM>-<4 số>, theo chi nhánh), ngày, khách, kho bán / kho mua,
--                  tiền bán, tiền mua, chiết khấu, trừ hao, phải thu / phải trả và cách thanh toán.
--   invoice_lines  dòng bán (món có tem trong kho, bán xong chuyển SOLD; không bán được món không còn trong kho)
--                  và dòng mua vào (vàng khách bán lại).
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS sales;

CREATE TABLE IF NOT EXISTS sales.invoices (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    invoice_no VARCHAR(30) NOT NULL,            -- HD2612-0001: đánh số lại mỗi tháng, theo chi nhánh
    invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
    customer_id BIGINT NULL,                    -- khách hàng (cùng chi nhánh); NULL = khách lẻ
    customer_name VARCHAR(255) NULL,            -- tên / điện thoại khách lúc lập hóa đơn
    customer_phone VARCHAR(20) NULL,
    staff_name VARCHAR(255) NULL,               -- nhân viên bán
    sale_method VARCHAR(50) NULL,               -- hình thức bán (Bán lẻ, Bán sỉ…)
    buy_method VARCHAR(50) NULL,                -- hình thức mua (Thu mua, Thu đổi…)
    sell_warehouse_id BIGINT NULL,              -- kho xuất hàng bán
    buy_warehouse_id BIGINT NULL,               -- kho nhận hàng mua vào
    note VARCHAR(500) NULL,
    sell_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,      -- tổng tiền hàng bán
    buy_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,       -- tổng tiền hàng mua vào
    discount_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,  -- chiết khấu (trừ vào tiền bán)
    wastage_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,   -- trừ hao (trừ vào tiền mua)
    net_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,       -- > 0: khách trả; < 0: cửa hàng trả khách
    transfer_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,  -- phần thanh toán bằng chuyển khoản
    cash_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,      -- phần thanh toán bằng tiền mặt = |net| − chuyển khoản
    bank VARCHAR(100) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_invoices PRIMARY KEY (id),
    CONSTRAINT uq_invoices_uuid UNIQUE (uuid),
    CONSTRAINT ck_invoices_money CHECK (
        sell_amount >= 0 AND buy_amount >= 0 AND discount_amount >= 0 AND discount_amount <= sell_amount
        AND wastage_amount >= 0 AND wastage_amount <= buy_amount
        AND transfer_amount >= 0 AND cash_amount >= 0 AND transfer_amount + cash_amount = abs(net_amount)),
    CONSTRAINT fk_invoices_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_invoices_customer FOREIGN KEY (branch_id, customer_id) REFERENCES partner.customers(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_invoices_sell_warehouse FOREIGN KEY (branch_id, sell_warehouse_id) REFERENCES inventory.warehouses(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_invoices_buy_warehouse FOREIGN KEY (branch_id, buy_warehouse_id) REFERENCES inventory.warehouses(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_invoices_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_invoices_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_invoices_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
-- Số hóa đơn không dùng lại, kể cả hóa đơn đã xóa.
CREATE UNIQUE INDEX IF NOT EXISTS uq_invoices_no ON sales.invoices (branch_id, invoice_no);
CREATE INDEX IF NOT EXISTS ix_invoices_date ON sales.invoices (branch_id, invoice_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_invoices_customer ON sales.invoices (customer_id);

CREATE TABLE IF NOT EXISTS sales.invoice_lines (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    invoice_id BIGINT NOT NULL,
    line_no INT NOT NULL,                       -- thứ tự dòng trên hóa đơn, từ 1
    kind VARCHAR(4) NOT NULL,                   -- SELL: cửa hàng bán ra; BUY: cửa hàng mua vào
    product_id BIGINT NULL,                     -- món có tem đã bán (dòng SELL); NULL với hàng mua vào
    code VARCHAR(50) NOT NULL,
    sub_code VARCHAR(50) NULL,
    name VARCHAR(255) NOT NULL,
    gold_type_code VARCHAR(50) NULL,            -- tuổi vàng lúc lập ('9999', '18K'…)
    qty INT NOT NULL DEFAULT 1,
    total_weight NUMERIC(18, 4) NOT NULL DEFAULT 0,
    stone_weight NUMERIC(18, 4) NOT NULL DEFAULT 0,
    price NUMERIC(18, 2) NOT NULL DEFAULT 0,    -- đơn giá (đồng / chỉ vàng)
    labor_fee NUMERIC(18, 2) NOT NULL DEFAULT 0,
    stone_fee NUMERIC(18, 2) NOT NULL DEFAULT 0,
    amount NUMERIC(24, 6) NOT NULL DEFAULT 0,   -- thành tiền = TL vàng × đơn giá (+ công + đá với dòng bán)
    note VARCHAR(500) NULL,
    CONSTRAINT pk_invoice_lines PRIMARY KEY (id),
    CONSTRAINT uq_invoice_lines_no UNIQUE (invoice_id, line_no),
    CONSTRAINT ck_invoice_lines_kind CHECK (kind IN ('SELL', 'BUY')),
    CONSTRAINT ck_invoice_lines_values CHECK (
        line_no > 0 AND qty > 0 AND total_weight >= 0 AND stone_weight >= 0 AND stone_weight <= total_weight
        AND price >= 0 AND labor_fee >= 0 AND stone_fee >= 0 AND amount >= 0),
    CONSTRAINT fk_invoice_lines_invoice FOREIGN KEY (invoice_id) REFERENCES sales.invoices(id) ON DELETE CASCADE,
    CONSTRAINT fk_invoice_lines_product FOREIGN KEY (product_id) REFERENCES catalog.products(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS ix_invoice_lines_product ON sales.invoice_lines (product_id) WHERE product_id IS NOT NULL;
