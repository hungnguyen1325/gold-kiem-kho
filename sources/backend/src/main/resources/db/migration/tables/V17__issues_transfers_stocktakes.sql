-- =====================================================================
-- V17 inventory: xuất kho, chuyển kho, kiểm kho.
--   issues / issue_lines              phiếu xuất (trả NCC, đem nấu, hư hỏng…): món chuyển sang ISSUED, rời kho.
--   transfers / transfer_lines        phiếu chuyển kho trong một chi nhánh: món đổi kho đang chứa.
--   stocktakes / stocktake_lines      phiếu kiểm kho: so món quét được với sổ sách (khớp / thiếu / thừa), không tự điều chỉnh kho.
-- Trạng thái hàng thêm ISSUED (đã xuất kho, không còn bán được).
-- =====================================================================

ALTER TYPE catalog.product_status ADD VALUE IF NOT EXISTS 'ISSUED';

CREATE TABLE IF NOT EXISTS inventory.issues (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    issue_no VARCHAR(30) NOT NULL,              -- XK2612-0001: đánh số lại mỗi tháng, theo chi nhánh
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    reason VARCHAR(20) NOT NULL,                -- RETURN_SUPPLIER: trả NCC; MELT: đem nấu / chế tác; DAMAGED: hư hỏng / mất; OTHER
    supplier_id BIGINT NULL,                    -- nhà cung cấp nhận hàng (khi trả NCC)
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_issues PRIMARY KEY (id),
    CONSTRAINT uq_issues_uuid UNIQUE (uuid),
    CONSTRAINT ck_issues_reason CHECK (reason IN ('RETURN_SUPPLIER', 'MELT', 'DAMAGED', 'OTHER')),
    CONSTRAINT fk_issues_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_issues_supplier FOREIGN KEY (branch_id, supplier_id) REFERENCES partner.suppliers(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_issues_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_issues_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_issues_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_issues_no ON inventory.issues (branch_id, issue_no);
CREATE INDEX IF NOT EXISTS ix_issues_date ON inventory.issues (branch_id, issue_date DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS inventory.issue_lines (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    issue_id BIGINT NOT NULL,
    line_no INT NOT NULL,
    product_id BIGINT NOT NULL,                 -- món xuất ra khỏi kho
    warehouse_id BIGINT NOT NULL,               -- kho món nằm trước khi xuất (xóa phiếu thì trả về kho này)
    capital_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,  -- tiền vốn của món lúc xuất
    CONSTRAINT pk_issue_lines PRIMARY KEY (id),
    CONSTRAINT uq_issue_lines_no UNIQUE (issue_id, line_no),
    CONSTRAINT ck_issue_lines_values CHECK (line_no > 0 AND capital_cost >= 0),
    CONSTRAINT fk_issue_lines_issue FOREIGN KEY (issue_id) REFERENCES inventory.issues(id) ON DELETE CASCADE,
    CONSTRAINT fk_issue_lines_product FOREIGN KEY (product_id) REFERENCES catalog.products(id) ON DELETE RESTRICT,
    CONSTRAINT fk_issue_lines_warehouse FOREIGN KEY (warehouse_id) REFERENCES inventory.warehouses(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS ix_issue_lines_product ON inventory.issue_lines (product_id);

CREATE TABLE IF NOT EXISTS inventory.transfers (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    transfer_no VARCHAR(30) NOT NULL,           -- CK2612-0001: đánh số lại mỗi tháng, theo chi nhánh
    transfer_date DATE NOT NULL DEFAULT CURRENT_DATE,
    to_warehouse_id BIGINT NOT NULL,            -- kho nhận (cùng chi nhánh)
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_transfers PRIMARY KEY (id),
    CONSTRAINT uq_transfers_uuid UNIQUE (uuid),
    CONSTRAINT fk_transfers_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_transfers_to_warehouse FOREIGN KEY (branch_id, to_warehouse_id) REFERENCES inventory.warehouses(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_transfers_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_transfers_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_transfers_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_transfers_no ON inventory.transfers (branch_id, transfer_no);
CREATE INDEX IF NOT EXISTS ix_transfers_date ON inventory.transfers (branch_id, transfer_date DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS inventory.transfer_lines (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    transfer_id BIGINT NOT NULL,
    line_no INT NOT NULL,
    product_id BIGINT NOT NULL,
    from_warehouse_id BIGINT NOT NULL,          -- kho món nằm trước khi chuyển
    CONSTRAINT pk_transfer_lines PRIMARY KEY (id),
    CONSTRAINT uq_transfer_lines_no UNIQUE (transfer_id, line_no),
    CONSTRAINT ck_transfer_lines_no CHECK (line_no > 0),
    CONSTRAINT fk_transfer_lines_transfer FOREIGN KEY (transfer_id) REFERENCES inventory.transfers(id) ON DELETE CASCADE,
    CONSTRAINT fk_transfer_lines_product FOREIGN KEY (product_id) REFERENCES catalog.products(id) ON DELETE RESTRICT,
    CONSTRAINT fk_transfer_lines_from FOREIGN KEY (from_warehouse_id) REFERENCES inventory.warehouses(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS ix_transfer_lines_product ON inventory.transfer_lines (product_id);

CREATE TABLE IF NOT EXISTS inventory.stocktakes (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    stocktake_no VARCHAR(30) NOT NULL,          -- KK2612-0001: đánh số lại mỗi tháng, theo chi nhánh
    stocktake_date DATE NOT NULL DEFAULT CURRENT_DATE,
    warehouse_id BIGINT NULL,                   -- kho được kiểm; NULL = mọi kho của chi nhánh
    expected_count INT NOT NULL DEFAULT 0,      -- số món sổ sách (trong kho) lúc lưu
    found_count INT NOT NULL DEFAULT 0,         -- có trên sổ và đã quét thấy
    missing_count INT NOT NULL DEFAULT 0,       -- có trên sổ nhưng không quét thấy
    extra_count INT NOT NULL DEFAULT 0,         -- quét thấy nhưng sổ không ghi ở kho này
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_stocktakes PRIMARY KEY (id),
    CONSTRAINT uq_stocktakes_uuid UNIQUE (uuid),
    CONSTRAINT ck_stocktakes_counts CHECK (expected_count >= 0 AND found_count >= 0 AND missing_count >= 0 AND extra_count >= 0
        AND found_count + missing_count = expected_count),
    CONSTRAINT fk_stocktakes_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_stocktakes_warehouse FOREIGN KEY (branch_id, warehouse_id) REFERENCES inventory.warehouses(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_stocktakes_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_stocktakes_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_stocktakes_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_stocktakes_no ON inventory.stocktakes (branch_id, stocktake_no);
CREATE INDEX IF NOT EXISTS ix_stocktakes_date ON inventory.stocktakes (branch_id, stocktake_date DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS inventory.stocktake_lines (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    stocktake_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    result VARCHAR(10) NOT NULL,                -- FOUND / MISSING / EXTRA
    warehouse_id BIGINT NULL,                   -- kho sổ sách ghi cho món lúc kiểm
    CONSTRAINT pk_stocktake_lines PRIMARY KEY (id),
    CONSTRAINT uq_stocktake_lines_product UNIQUE (stocktake_id, product_id),
    CONSTRAINT ck_stocktake_lines_result CHECK (result IN ('FOUND', 'MISSING', 'EXTRA')),
    CONSTRAINT fk_stocktake_lines_stocktake FOREIGN KEY (stocktake_id) REFERENCES inventory.stocktakes(id) ON DELETE CASCADE,
    CONSTRAINT fk_stocktake_lines_product FOREIGN KEY (product_id) REFERENCES catalog.products(id) ON DELETE RESTRICT,
    CONSTRAINT fk_stocktake_lines_warehouse FOREIGN KEY (warehouse_id) REFERENCES inventory.warehouses(id) ON DELETE RESTRICT
);
