-- =====================================================================
-- V14 inventory: phiếu nhập hàng.
--   receipts       đầu phiếu: số phiếu (PN<yyMM>-<4 số>, theo chi nhánh), ngày, kho nhập, nhà cung cấp,
--                  tổng tiền vốn và số tiền đã trả nhà cung cấp (tiền mặt / chuyển khoản).
--   receipt_lines  mỗi dòng là một món hàng được tạo và nhập kho bởi phiếu (catalog.products), kèm tiền vốn lúc nhập.
-- =====================================================================

CREATE TABLE IF NOT EXISTS inventory.receipts (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    warehouse_id BIGINT NOT NULL,               -- kho nhập
    supplier_id BIGINT NULL,                    -- nhà cung cấp (cùng chi nhánh)
    receipt_no VARCHAR(30) NOT NULL,            -- PN2612-0001: đánh số lại mỗi tháng, theo chi nhánh
    receipt_date DATE NOT NULL DEFAULT CURRENT_DATE,
    note VARCHAR(500) NULL,
    total_cost NUMERIC(18, 2) NOT NULL DEFAULT 0,          -- tổng tiền vốn các dòng = phải trả nhà cung cấp
    cash_paid_cost NUMERIC(18, 2) NOT NULL DEFAULT 0,      -- đã trả bằng tiền mặt
    transfer_paid_cost NUMERIC(18, 2) NOT NULL DEFAULT 0,  -- đã trả bằng chuyển khoản
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_receipts PRIMARY KEY (id),
    CONSTRAINT uq_receipts_uuid UNIQUE (uuid),
    CONSTRAINT ck_receipts_money CHECK (
        total_cost >= 0 AND cash_paid_cost >= 0 AND transfer_paid_cost >= 0 AND cash_paid_cost + transfer_paid_cost <= total_cost),
    CONSTRAINT fk_receipts_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_receipts_warehouse FOREIGN KEY (branch_id, warehouse_id) REFERENCES inventory.warehouses(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_receipts_supplier FOREIGN KEY (branch_id, supplier_id) REFERENCES partner.suppliers(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_receipts_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_receipts_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_receipts_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
-- Số phiếu không dùng lại, kể cả phiếu đã xóa.
CREATE UNIQUE INDEX IF NOT EXISTS uq_receipts_no ON inventory.receipts (branch_id, receipt_no);
CREATE INDEX IF NOT EXISTS ix_receipts_date ON inventory.receipts (branch_id, receipt_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_receipts_supplier ON inventory.receipts (supplier_id);
CREATE INDEX IF NOT EXISTS ix_receipts_warehouse ON inventory.receipts (warehouse_id);

CREATE TABLE IF NOT EXISTS inventory.receipt_lines (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    receipt_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,                 -- món hàng do dòng này tạo ra (mỗi món chỉ thuộc một phiếu nhập)
    line_no INT NOT NULL,                       -- thứ tự dòng trên phiếu, từ 1
    capital_cost NUMERIC(18, 2) NOT NULL DEFAULT 0,  -- tiền vốn của món lúc nhập
    CONSTRAINT pk_receipt_lines PRIMARY KEY (id),
    CONSTRAINT uq_receipt_lines_product UNIQUE (product_id),
    CONSTRAINT uq_receipt_lines_no UNIQUE (receipt_id, line_no),
    CONSTRAINT ck_receipt_lines_money CHECK (capital_cost >= 0 AND line_no > 0),
    CONSTRAINT fk_receipt_lines_receipt FOREIGN KEY (receipt_id) REFERENCES inventory.receipts(id) ON DELETE CASCADE,
    CONSTRAINT fk_receipt_lines_product FOREIGN KEY (product_id) REFERENCES catalog.products(id) ON DELETE RESTRICT
);
