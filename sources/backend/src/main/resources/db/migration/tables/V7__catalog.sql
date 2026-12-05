-- =====================================================================
-- V7 catalog: tuổi vàng, bảng giá vàng, đơn vị tính, nhóm hàng, hàng hóa.
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS catalog;

-- Cách tính giá bán của một nhóm hàng (công thức cụ thể sẽ chốt sau).
DO $$ BEGIN CREATE TYPE catalog.pricing_method AS ENUM ('gold_weight', 'total_weight', 'fixed_price'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- Vòng đời một món hàng: draft = chưa nhập kho, in_stock = đang trong kho, sold = đã bán.
DO $$ BEGIN CREATE TYPE catalog.product_status AS ENUM ('draft', 'in_stock', 'sold'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Tuổi vàng (9999, 98, 18K, 14K, 10K, bạc…). Trước đây là catalog.currencies.
CREATE TABLE IF NOT EXISTS catalog.gold_types (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    code VARCHAR(50) NOT NULL,                  -- '9999', '18K'…: hiện trên lưới và tem
    name VARCHAR(255) NOT NULL,
    purity NUMERIC(6, 2) NOT NULL,              -- hàm lượng ‰: 999.90, 750.00…
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_gold_types PRIMARY KEY (id),
    CONSTRAINT uq_gold_types_uuid UNIQUE (uuid),
    CONSTRAINT ck_gold_types_purity CHECK (purity > 0 AND purity <= 1000),
    CONSTRAINT fk_gold_types_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_gold_types_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_gold_types_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_gold_types_code ON catalog.gold_types (code) WHERE deleted_at IS NULL;

-- Bảng giá vàng (đồng / chỉ). Mỗi lần đổi giá thêm một dòng, không sửa dòng cũ:
-- giá hiện tại = dòng mới nhất (view catalog.v_current_gold_prices trong R__views.sql); các dòng cũ là lịch sử cho biểu đồ giá.
CREATE TABLE IF NOT EXISTS catalog.gold_prices (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    gold_type_id BIGINT NOT NULL,
    retail_buy_price NUMERIC(18, 2) NOT NULL,       -- giá mua vào (lẻ)
    retail_sell_price NUMERIC(18, 2) NOT NULL,      -- giá bán ra (lẻ)
    wholesale_buy_price NUMERIC(18, 2) NOT NULL,    -- giá mua vào (sỉ)
    wholesale_sell_price NUMERIC(18, 2) NOT NULL,   -- giá bán ra (sỉ)
    effective_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    CONSTRAINT pk_gold_prices PRIMARY KEY (id),
    CONSTRAINT uq_gold_prices_type_effective UNIQUE (gold_type_id, effective_at),
    CONSTRAINT ck_gold_prices_non_negative CHECK (
        retail_buy_price >= 0 AND retail_sell_price >= 0 AND wholesale_buy_price >= 0 AND wholesale_sell_price >= 0),
    CONSTRAINT fk_gold_prices_gold_type FOREIGN KEY (gold_type_id) REFERENCES catalog.gold_types(id) ON DELETE RESTRICT,
    CONSTRAINT fk_gold_prices_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);

-- Đơn vị tính (Chiếc, Đôi, Bộ, Miếng, Chỉ…).
CREATE TABLE IF NOT EXISTS catalog.units (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    code VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,                 -- hiện trên lưới, tem, hóa đơn
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_units PRIMARY KEY (id),
    CONSTRAINT uq_units_uuid UNIQUE (uuid),
    CONSTRAINT fk_units_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_units_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_units_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_units_code ON catalog.units (code) WHERE deleted_at IS NULL;

-- Nhóm hàng (cây nhiều cấp). Cách tính giá nằm thẳng trên nhóm: bảng pricing_rules cũ
-- chỉ có tên + method nên được gộp vào cột pricing_method.
CREATE TABLE IF NOT EXISTS catalog.product_groups (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    parent_id BIGINT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    product_code_prefix VARCHAR(20) NULL,       -- đầu mã cho hàng mới: 'NU18' -> NU18-00521
    pricing_method catalog.pricing_method NOT NULL DEFAULT 'gold_weight',
    default_gold_type_id BIGINT NULL,           -- tuổi vàng gợi ý khi thêm hàng vào nhóm
    sort_order INT NOT NULL DEFAULT 0,
    description VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_product_groups PRIMARY KEY (id),
    CONSTRAINT uq_product_groups_uuid UNIQUE (uuid),
    CONSTRAINT uq_product_groups_branch_id UNIQUE (branch_id, id),
    CONSTRAINT ck_product_groups_not_own_parent CHECK (parent_id IS NULL OR parent_id <> id),
    CONSTRAINT fk_product_groups_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_product_groups_parent FOREIGN KEY (branch_id, parent_id) REFERENCES catalog.product_groups(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_product_groups_default_gold_type FOREIGN KEY (default_gold_type_id) REFERENCES catalog.gold_types(id) ON DELETE RESTRICT,
    CONSTRAINT fk_product_groups_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_product_groups_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_product_groups_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_product_groups_code ON catalog.product_groups (branch_id, code) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_product_groups_parent ON catalog.product_groups (branch_id, parent_id);

-- =====================================================================
-- catalog.products: mỗi dòng là MỘT món hàng có tem (danh mục hàng hóa).
--   Trọng lượng (chỉ): nhập tổng TL và TL đá; TL vàng = tổng − đá (cột tính sẵn).
--   Giá bán: labor_fee (tiền công), stone_fee (tiền đá), sell_price (giá bán).
--   Vốn:     purchase_price (giá mua vào), cost_labor_fee (công gốc), cost_stone_fee (đá gốc),
--            capital_cost (tiền vốn: tính sẵn ở nơi khác rồi ghi vào; app chỉ hiển thị).
-- =====================================================================
CREATE TABLE IF NOT EXISTS catalog.products (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    group_id BIGINT NOT NULL,
    gold_type_id BIGINT NOT NULL,               -- tuổi vàng
    warehouse_id BIGINT NULL,                   -- kho đang chứa (bắt buộc khi in_stock)
    supplier_id BIGINT NULL,
    image_id BIGINT NULL,
    code VARCHAR(50) NOT NULL,                  -- mã hàng
    sub_code VARCHAR(50) NULL,                  -- mã phụ
    barcode VARCHAR(100) NULL,                  -- mã vạch trên tem
    name VARCHAR(255) NOT NULL,
    vat_name VARCHAR(255) NULL,                 -- tên in trên hóa đơn VAT
    unit_id BIGINT NOT NULL,                    -- đơn vị tính
    total_weight NUMERIC(18, 4) NOT NULL DEFAULT 0,
    stone_weight NUMERIC(18, 4) NOT NULL DEFAULT 0,
    gold_weight NUMERIC(18, 4) GENERATED ALWAYS AS (total_weight - stone_weight) STORED,
    labor_fee NUMERIC(18, 2) NOT NULL DEFAULT 0,
    stone_fee NUMERIC(18, 2) NOT NULL DEFAULT 0,
    sell_price NUMERIC(18, 2) NULL,
    purchase_price NUMERIC(18, 2) NOT NULL DEFAULT 0,   -- giá mua vào
    cost_labor_fee NUMERIC(18, 2) NOT NULL DEFAULT 0,   -- công gốc
    cost_stone_fee NUMERIC(18, 2) NOT NULL DEFAULT 0,   -- đá gốc
    capital_cost NUMERIC(18, 2) NOT NULL DEFAULT 0,     -- tiền vốn
    status catalog.product_status NOT NULL DEFAULT 'draft',
    tag_printed_at TIMESTAMPTZ NULL,            -- lần in tem gần nhất; NULL = chưa in
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_products PRIMARY KEY (id),
    CONSTRAINT uq_products_uuid UNIQUE (uuid),
    CONSTRAINT ck_products_weights CHECK (stone_weight >= 0 AND total_weight >= stone_weight),
    CONSTRAINT ck_products_money CHECK (
        labor_fee >= 0 AND stone_fee >= 0 AND (sell_price IS NULL OR sell_price >= 0)
        AND purchase_price >= 0 AND cost_labor_fee >= 0 AND cost_stone_fee >= 0 AND capital_cost >= 0),
    CONSTRAINT ck_products_in_stock_has_warehouse CHECK (status <> 'in_stock' OR warehouse_id IS NOT NULL),
    CONSTRAINT fk_products_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_products_group FOREIGN KEY (branch_id, group_id) REFERENCES catalog.product_groups(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_products_gold_type FOREIGN KEY (gold_type_id) REFERENCES catalog.gold_types(id) ON DELETE RESTRICT,
    CONSTRAINT fk_products_unit FOREIGN KEY (unit_id) REFERENCES catalog.units(id) ON DELETE RESTRICT,
    CONSTRAINT fk_products_warehouse FOREIGN KEY (branch_id, warehouse_id) REFERENCES inventory.warehouses(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_products_supplier FOREIGN KEY (branch_id, supplier_id) REFERENCES partner.suppliers(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_products_image FOREIGN KEY (image_id) REFERENCES media.images(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_products_code ON catalog.products (branch_id, code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_products_barcode ON catalog.products (branch_id, barcode) WHERE barcode IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_products_group ON catalog.products (branch_id, group_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_products_status ON catalog.products (branch_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_products_gold_type ON catalog.products (gold_type_id);
CREATE INDEX IF NOT EXISTS ix_products_warehouse ON catalog.products (warehouse_id);
CREATE INDEX IF NOT EXISTS ix_products_supplier ON catalog.products (supplier_id);
CREATE INDEX IF NOT EXISTS ix_products_unit ON catalog.products (unit_id);
-- Tìm theo một phần mã / mã vạch / tên (ILIKE '%…%').
CREATE INDEX IF NOT EXISTS ix_products_code_trgm ON catalog.products USING gin (code gin_trgm_ops);
CREATE INDEX IF NOT EXISTS ix_products_barcode_trgm ON catalog.products USING gin (barcode gin_trgm_ops);
CREATE INDEX IF NOT EXISTS ix_products_name_trgm ON catalog.products USING gin (name gin_trgm_ops);
