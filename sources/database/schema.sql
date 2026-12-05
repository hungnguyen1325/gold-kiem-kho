-- =====================================================================
-- Database Gold Kiểm Kho: các bảng danh mục (tài khoản, chi nhánh, kho, hàng hóa, khách hàng, nhà cung cấp).
-- Cần PostgreSQL 18+ (uuidv7()). Chạy lại được nhiều lần (IF NOT EXISTS).
--
-- Thứ tự chạy: schema.sql -> functions.sql -> views.sql -> triggers.sql
--   schema.sql    kiểu dữ liệu, bảng, khóa, index, dữ liệu wiki
--   functions.sql hàm nghiệp vụ (tạo / sửa tài khoản, tìm hàng)
--   views.sql     view (giá vàng hiện tại, bảng chưa có wiki)
--   triggers.sql  hàm trigger và trigger (tự cập nhật updated_at)
--
-- Quy ước đặt tên
--   * Schema theo nghiệp vụ: common, auth, media, organization, inventory, catalog, partner, finance, sales.
--   * Tên bảng: tiếng Anh, snake_case, SỐ NHIỀU (images, gold_types…).
--   * Khóa: pk_<bảng>, fk_<bảng>_<cột>, uq_<bảng>_<cột>, ck_<bảng>_<ý nghĩa>, ix_<bảng>_<cột>.
--   * Tiền: NUMERIC(18,2) đồng, tên kết thúc bằng _price / _fee / _cost.
--     Trọng lượng: NUMERIC(18,4) chỉ, tên kết thúc bằng _weight.
--   * Cột kiểm vết giống nhau ở mọi bảng: created_at/by, updated_at/by, deleted_at/by.
--     Xóa = xóa mềm (deleted_at có giá trị). Ngừng dùng = is_active = false.
--     Không còn trạng thái 'deleted' trong enum (trùng với deleted_at).
--   * Mã (code) chỉ cần duy nhất trong các dòng chưa xóa (unique index có WHERE deleted_at IS NULL).
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;  -- tìm kiếm ILIKE '%từ khóa%' theo mã / tên hàng

CREATE SCHEMA IF NOT EXISTS common;        -- kiểu dữ liệu và hàm dùng chung
CREATE SCHEMA IF NOT EXISTS auth;          -- tài khoản đăng nhập
CREATE SCHEMA IF NOT EXISTS media;         -- file ảnh
CREATE SCHEMA IF NOT EXISTS organization;  -- chi nhánh
CREATE SCHEMA IF NOT EXISTS inventory;     -- kho
CREATE SCHEMA IF NOT EXISTS catalog;       -- tuổi vàng, bảng giá, nhóm hàng, hàng hóa
CREATE SCHEMA IF NOT EXISTS partner;       -- khách hàng, nhà cung cấp
CREATE SCHEMA IF NOT EXISTS finance;       -- tài khoản kế toán, định khoản, thu chi
CREATE SCHEMA IF NOT EXISTS sales;         -- hóa đơn mua bán

-- ---------------------------------------------------------------------
-- Kiểu dữ liệu
-- ---------------------------------------------------------------------
DO $$ BEGIN CREATE TYPE common.gender AS ENUM ('MALE', 'FEMALE', 'OTHER'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE auth.account_status AS ENUM ('ACTIVE', 'LOCKED', 'DISABLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE media.storage_provider AS ENUM ('LOCAL', 'S3'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- Cách tính giá bán của một nhóm hàng (công thức cụ thể sẽ chốt sau).
DO $$ BEGIN CREATE TYPE catalog.pricing_method AS ENUM ('GOLD_WEIGHT', 'TOTAL_WEIGHT', 'FIXED_PRICE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- Vòng đời một món hàng: DRAFT = chưa nhập kho, IN_STOCK = đang trong kho, SOLD = đã bán.
DO $$ BEGIN CREATE TYPE catalog.product_status AS ENUM ('DRAFT', 'IN_STOCK', 'SOLD', 'ISSUED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =====================================================================
-- auth
-- =====================================================================
CREATE TABLE IF NOT EXISTS auth.accounts (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    username VARCHAR(100) NOT NULL,
    password VARCHAR(255) NOT NULL,         -- chỉ lưu chuỗi băm (argon2/bcrypt), không lưu mật khẩu
    status auth.account_status NOT NULL DEFAULT 'ACTIVE',
    last_login_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_accounts PRIMARY KEY (id),
    CONSTRAINT uq_accounts_uuid UNIQUE (uuid),
    CONSTRAINT fk_accounts_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_accounts_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_accounts_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
-- Tên đăng nhập không phân biệt hoa thường.
CREATE UNIQUE INDEX IF NOT EXISTS uq_accounts_username ON auth.accounts (lower(username)) WHERE deleted_at IS NULL;

-- =====================================================================
-- media
-- =====================================================================
CREATE TABLE IF NOT EXISTS media.images (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    provider media.storage_provider NOT NULL DEFAULT 'LOCAL',
    url VARCHAR(1000) NOT NULL,
    mime_type VARCHAR(100) NULL,
    size_bytes BIGINT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    CONSTRAINT pk_images PRIMARY KEY (id),
    CONSTRAINT uq_images_uuid UNIQUE (uuid),
    CONSTRAINT ck_images_size CHECK (size_bytes IS NULL OR size_bytes >= 0),
    CONSTRAINT fk_images_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_images_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);

-- Hồ sơ 1-1 với tài khoản: xóa theo tài khoản, nên không có deleted_at riêng.
CREATE TABLE IF NOT EXISTS auth.account_profiles (
    account_id BIGINT NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NULL,
    phone VARCHAR(20) NULL,
    gender common.gender NULL,
    birth_date DATE NULL,
    address VARCHAR(500) NULL,
    avatar_image_id BIGINT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    CONSTRAINT pk_account_profiles PRIMARY KEY (account_id),
    CONSTRAINT fk_account_profiles_account FOREIGN KEY (account_id) REFERENCES auth.accounts(id) ON DELETE CASCADE,
    CONSTRAINT fk_account_profiles_avatar_image FOREIGN KEY (avatar_image_id) REFERENCES media.images(id) ON DELETE SET NULL,
    CONSTRAINT fk_account_profiles_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_account_profiles_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);

-- =====================================================================
-- organization
-- =====================================================================
-- Nhóm chi nhánh nhiều cấp (vd. Miền Nam › TP.HCM).
CREATE TABLE IF NOT EXISTS organization.branch_groups (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    parent_id BIGINT NULL,                      -- NULL = nhóm gốc
    name VARCHAR(255) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_branch_groups PRIMARY KEY (id),
    CONSTRAINT uq_branch_groups_uuid UNIQUE (uuid),
    CONSTRAINT ck_branch_groups_not_own_parent CHECK (parent_id IS NULL OR parent_id <> id),
    CONSTRAINT fk_branch_groups_parent FOREIGN KEY (parent_id) REFERENCES organization.branch_groups(id) ON DELETE RESTRICT,
    CONSTRAINT fk_branch_groups_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_branch_groups_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_branch_groups_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_branch_groups_name ON organization.branch_groups (COALESCE(parent_id, 0), lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_branch_groups_parent ON organization.branch_groups (parent_id);

CREATE TABLE IF NOT EXISTS organization.branches (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    group_id BIGINT NULL,                       -- nhóm chi nhánh (NULL = chưa phân nhóm)
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NULL,
    email VARCHAR(255) NULL,
    address VARCHAR(500) NULL,
    tax_code VARCHAR(20) NULL,
    is_main BOOLEAN NOT NULL DEFAULT false,     -- chi nhánh chính (chỉ một)
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_branches PRIMARY KEY (id),
    CONSTRAINT uq_branches_uuid UNIQUE (uuid),
    CONSTRAINT fk_branches_group FOREIGN KEY (group_id) REFERENCES organization.branch_groups(id) ON DELETE RESTRICT,
    CONSTRAINT fk_branches_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_branches_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_branches_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_branches_code ON organization.branches (code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_branches_main ON organization.branches (is_main) WHERE is_main AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_branches_group ON organization.branches (group_id);

-- =====================================================================
-- inventory
--   Bảng thuộc chi nhánh có UNIQUE (branch_id, id) để khóa ngoại kép (branch_id, x_id)
--   bảo đảm bảng con chỉ trỏ tới dòng cùng chi nhánh.
--   Các bảng nhóm (nhóm kho, nhóm hàng, nhóm khách hàng, nhóm nhà cung cấp) dùng chung cho mọi chi nhánh.
-- =====================================================================
CREATE TABLE IF NOT EXISTS inventory.warehouse_groups (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_warehouse_groups PRIMARY KEY (id),
    CONSTRAINT uq_warehouse_groups_uuid UNIQUE (uuid),
    CONSTRAINT fk_warehouse_groups_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_warehouse_groups_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_warehouse_groups_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_warehouse_groups_code ON inventory.warehouse_groups (code) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS inventory.warehouses (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    group_id BIGINT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    address VARCHAR(500) NULL,
    description VARCHAR(500) NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_warehouses PRIMARY KEY (id),
    CONSTRAINT uq_warehouses_uuid UNIQUE (uuid),
    CONSTRAINT uq_warehouses_branch_id UNIQUE (branch_id, id),
    CONSTRAINT fk_warehouses_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_warehouses_group FOREIGN KEY (group_id) REFERENCES inventory.warehouse_groups(id) ON DELETE RESTRICT,
    CONSTRAINT fk_warehouses_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_warehouses_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_warehouses_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_warehouses_code ON inventory.warehouses (branch_id, code) WHERE deleted_at IS NULL;

-- =====================================================================
-- catalog
-- =====================================================================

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
-- giá hiện tại = dòng mới nhất (view catalog.v_current_gold_prices trong views.sql); các dòng cũ là lịch sử cho biểu đồ giá.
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
    parent_id BIGINT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    product_code_prefix VARCHAR(20) NULL,       -- đầu mã cho hàng mới: 'NU18' -> NU18-00521
    pricing_method catalog.pricing_method NOT NULL DEFAULT 'GOLD_WEIGHT',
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
    CONSTRAINT ck_product_groups_not_own_parent CHECK (parent_id IS NULL OR parent_id <> id),
    CONSTRAINT fk_product_groups_parent FOREIGN KEY (parent_id) REFERENCES catalog.product_groups(id) ON DELETE RESTRICT,
    CONSTRAINT fk_product_groups_default_gold_type FOREIGN KEY (default_gold_type_id) REFERENCES catalog.gold_types(id) ON DELETE RESTRICT,
    CONSTRAINT fk_product_groups_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_product_groups_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_product_groups_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_product_groups_code ON catalog.product_groups (code) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_product_groups_parent ON catalog.product_groups (parent_id);

-- =====================================================================
-- partner
-- =====================================================================
CREATE TABLE IF NOT EXISTS partner.customer_groups (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_customer_groups PRIMARY KEY (id),
    CONSTRAINT uq_customer_groups_uuid UNIQUE (uuid),
    CONSTRAINT fk_customer_groups_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_customer_groups_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_customer_groups_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_customer_groups_code ON partner.customer_groups (code) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS partner.customers (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    group_id BIGINT NULL,
    code VARCHAR(50) NOT NULL,                  -- mã khách: mặc định là số điện thoại
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NULL,
    email VARCHAR(255) NULL,
    gender common.gender NULL,
    birth_date DATE NULL,
    address VARCHAR(500) NULL,
    id_card_number VARCHAR(20) NULL,            -- số căn cước
    id_card_issued_date DATE NULL,
    id_card_issued_place VARCHAR(255) NULL,
    id_card_front_image_id BIGINT NULL,
    id_card_back_image_id BIGINT NULL,
    tax_code VARCHAR(20) NULL,
    note VARCHAR(500) NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_customers PRIMARY KEY (id),
    CONSTRAINT uq_customers_uuid UNIQUE (uuid),
    CONSTRAINT uq_customers_branch_id UNIQUE (branch_id, id),
    CONSTRAINT fk_customers_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_customers_group FOREIGN KEY (group_id) REFERENCES partner.customer_groups(id) ON DELETE RESTRICT,
    CONSTRAINT fk_customers_id_card_front_image FOREIGN KEY (id_card_front_image_id) REFERENCES media.images(id) ON DELETE SET NULL,
    CONSTRAINT fk_customers_id_card_back_image FOREIGN KEY (id_card_back_image_id) REFERENCES media.images(id) ON DELETE SET NULL,
    CONSTRAINT fk_customers_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_customers_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_customers_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_customers_code ON partner.customers (branch_id, code) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_customers_phone ON partner.customers (branch_id, phone) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_customers_id_card_number ON partner.customers (id_card_number) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS partner.supplier_groups (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_supplier_groups PRIMARY KEY (id),
    CONSTRAINT uq_supplier_groups_uuid UNIQUE (uuid),
    CONSTRAINT fk_supplier_groups_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_supplier_groups_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_supplier_groups_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_supplier_groups_code ON partner.supplier_groups (code) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS partner.suppliers (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    group_id BIGINT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(255) NULL,
    phone VARCHAR(20) NULL,
    email VARCHAR(255) NULL,
    address VARCHAR(500) NULL,
    tax_code VARCHAR(20) NULL,
    note VARCHAR(500) NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_suppliers PRIMARY KEY (id),
    CONSTRAINT uq_suppliers_uuid UNIQUE (uuid),
    CONSTRAINT uq_suppliers_branch_id UNIQUE (branch_id, id),
    CONSTRAINT fk_suppliers_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_suppliers_group FOREIGN KEY (group_id) REFERENCES partner.supplier_groups(id) ON DELETE RESTRICT,
    CONSTRAINT fk_suppliers_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_suppliers_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_suppliers_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_suppliers_code ON partner.suppliers (branch_id, code) WHERE deleted_at IS NULL;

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
    warehouse_id BIGINT NULL,                   -- kho đang chứa (bắt buộc khi IN_STOCK)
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
    capital_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,     -- tiền vốn (không làm tròn)
    status catalog.product_status NOT NULL DEFAULT 'DRAFT',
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
    CONSTRAINT ck_products_in_stock_has_warehouse CHECK (status <> 'IN_STOCK' OR warehouse_id IS NOT NULL),
    CONSTRAINT fk_products_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_products_group FOREIGN KEY (group_id) REFERENCES catalog.product_groups(id) ON DELETE RESTRICT,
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

-- =====================================================================
-- inventory.receipts / receipt_lines: phiếu nhập hàng và các dòng (mỗi dòng một món hàng được tạo và nhập kho).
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
    total_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,          -- tổng tiền vốn các dòng = phải trả nhà cung cấp
    cash_paid_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,      -- đã trả bằng tiền mặt
    transfer_paid_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,  -- đã trả bằng chuyển khoản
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
    capital_cost NUMERIC(24, 6) NOT NULL DEFAULT 0,  -- tiền vốn của món lúc nhập = giá mua × TL vàng + công gốc + đá gốc
    CONSTRAINT pk_receipt_lines PRIMARY KEY (id),
    CONSTRAINT uq_receipt_lines_product UNIQUE (product_id),
    CONSTRAINT uq_receipt_lines_no UNIQUE (receipt_id, line_no),
    CONSTRAINT ck_receipt_lines_money CHECK (capital_cost >= 0 AND line_no > 0),
    CONSTRAINT fk_receipt_lines_receipt FOREIGN KEY (receipt_id) REFERENCES inventory.receipts(id) ON DELETE CASCADE,
    CONSTRAINT fk_receipt_lines_product FOREIGN KEY (product_id) REFERENCES catalog.products(id) ON DELETE RESTRICT
);

-- =====================================================================
-- inventory.issues / transfers / stocktakes: xuất kho, chuyển kho, kiểm kho (V17).
-- =====================================================================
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

-- =====================================================================
-- finance: tài khoản, định khoản tự động, hình thức thanh toán, thu chi, chốt ca (V18).
-- Dữ liệu tài khoản / định khoản nạp sẵn trong migration V18 (lấy từ gold_chuan).
-- =====================================================================
CREATE TABLE IF NOT EXISTS finance.accounts (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    code VARCHAR(20) NOT NULL,                  -- số hiệu tài khoản: 111, 1111, 131…
    name VARCHAR(300) NOT NULL,
    parent_id BIGINT NULL,                      -- tài khoản mẹ
    is_ledger BOOLEAN NOT NULL DEFAULT FALSE,   -- theo dõi sổ cái
    is_debt BOOLEAN NOT NULL DEFAULT FALSE,     -- theo dõi công nợ
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_accounts PRIMARY KEY (id),
    CONSTRAINT uq_accounts_uuid UNIQUE (uuid),
    CONSTRAINT ck_accounts_parent CHECK (parent_id IS NULL OR parent_id <> id),
    CONSTRAINT fk_accounts_parent FOREIGN KEY (parent_id) REFERENCES finance.accounts(id) ON DELETE RESTRICT,
    CONSTRAINT fk_accounts_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_accounts_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_accounts_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_accounts_code ON finance.accounts (lower(code)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS finance.posting_rules (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    code VARCHAR(20) NOT NULL,                  -- BTS, MTS, BTM, CK…
    name VARCHAR(300) NOT NULL,
    account_id BIGINT NULL,                     -- tài khoản hạch toán
    use_sell BOOLEAN NOT NULL DEFAULT FALSE,    -- chọn được làm hình thức bán trên hóa đơn
    use_buy BOOLEAN NOT NULL DEFAULT FALSE,     -- chọn được làm hình thức mua trên hóa đơn
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_posting_rules PRIMARY KEY (id),
    CONSTRAINT uq_posting_rules_uuid UNIQUE (uuid),
    CONSTRAINT fk_posting_rules_account FOREIGN KEY (account_id) REFERENCES finance.accounts(id) ON DELETE RESTRICT,
    CONSTRAINT fk_posting_rules_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_posting_rules_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_posting_rules_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_posting_rules_code ON finance.posting_rules (lower(code)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS finance.payment_methods (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    code VARCHAR(20) NOT NULL,
    name VARCHAR(100) NOT NULL,                 -- hiện ở ô chọn: "Tiền mặt", "Vietcombank – 0123…"
    kind VARCHAR(10) NOT NULL,                  -- CASH: tiền mặt; BANK: tài khoản ngân hàng
    bank_name VARCHAR(100) NULL,
    account_number VARCHAR(50) NULL,
    account_holder VARCHAR(255) NULL,
    posting_rule_id BIGINT NULL,                -- định khoản tự động khi thu / chi qua hình thức này
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_payment_methods PRIMARY KEY (id),
    CONSTRAINT uq_payment_methods_uuid UNIQUE (uuid),
    CONSTRAINT ck_payment_methods_kind CHECK (kind IN ('CASH', 'BANK')),
    CONSTRAINT fk_payment_methods_rule FOREIGN KEY (posting_rule_id) REFERENCES finance.posting_rules(id) ON DELETE RESTRICT,
    CONSTRAINT fk_payment_methods_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_payment_methods_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_payment_methods_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_methods_code ON finance.payment_methods (lower(code)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS finance.cash_vouchers (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    voucher_no VARCHAR(30) NOT NULL,            -- PT2612-0001 (thu) / PC2612-0001 (chi), theo chi nhánh
    kind VARCHAR(10) NOT NULL,                  -- RECEIPT: phiếu thu; PAYMENT: phiếu chi
    voucher_date DATE NOT NULL DEFAULT CURRENT_DATE,
    payment_method_id BIGINT NOT NULL,          -- thu / chi bằng tiền mặt hay tài khoản ngân hàng nào
    posting_rule_id BIGINT NULL,                -- định khoản đối ứng (thu khác, chi khác…)
    amount NUMERIC(24, 6) NOT NULL,
    partner_name VARCHAR(255) NULL,             -- người nộp / người nhận
    reason VARCHAR(500) NOT NULL,               -- lý do thu / chi
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_cash_vouchers PRIMARY KEY (id),
    CONSTRAINT uq_cash_vouchers_uuid UNIQUE (uuid),
    CONSTRAINT ck_cash_vouchers_kind CHECK (kind IN ('RECEIPT', 'PAYMENT')),
    CONSTRAINT ck_cash_vouchers_amount CHECK (amount > 0),
    CONSTRAINT fk_cash_vouchers_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_cash_vouchers_method FOREIGN KEY (payment_method_id) REFERENCES finance.payment_methods(id) ON DELETE RESTRICT,
    CONSTRAINT fk_cash_vouchers_rule FOREIGN KEY (posting_rule_id) REFERENCES finance.posting_rules(id) ON DELETE RESTRICT,
    CONSTRAINT fk_cash_vouchers_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_cash_vouchers_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_cash_vouchers_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cash_vouchers_no ON finance.cash_vouchers (branch_id, voucher_no);
CREATE INDEX IF NOT EXISTS ix_cash_vouchers_date ON finance.cash_vouchers (branch_id, voucher_date DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS finance.shift_closings (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    closing_date DATE NOT NULL,                 -- ngày của ca
    opening_cash NUMERIC(24, 6) NOT NULL DEFAULT 0,       -- tiền mặt đầu ca
    sales_cash_in NUMERIC(24, 6) NOT NULL DEFAULT 0,      -- hóa đơn: khách trả tiền mặt
    sales_cash_out NUMERIC(24, 6) NOT NULL DEFAULT 0,     -- hóa đơn: trả khách tiền mặt
    sales_transfer_in NUMERIC(24, 6) NOT NULL DEFAULT 0,  -- hóa đơn: khách chuyển khoản
    sales_transfer_out NUMERIC(24, 6) NOT NULL DEFAULT 0, -- hóa đơn: chuyển khoản trả khách
    voucher_cash_in NUMERIC(24, 6) NOT NULL DEFAULT 0,    -- phiếu thu tiền mặt
    voucher_cash_out NUMERIC(24, 6) NOT NULL DEFAULT 0,   -- phiếu chi tiền mặt
    expected_cash NUMERIC(24, 6) NOT NULL DEFAULT 0,      -- tiền mặt theo sổ = đầu ca + thu − chi
    counted_cash NUMERIC(24, 6) NOT NULL DEFAULT 0,       -- tiền mặt đếm thực tế
    difference NUMERIC(24, 6) NOT NULL DEFAULT 0,         -- thực tế − sổ (âm = thiếu)
    invoice_count INT NOT NULL DEFAULT 0,
    voucher_count INT NOT NULL DEFAULT 0,
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_shift_closings PRIMARY KEY (id),
    CONSTRAINT uq_shift_closings_uuid UNIQUE (uuid),
    CONSTRAINT ck_shift_closings_money CHECK (opening_cash >= 0 AND counted_cash >= 0),
    CONSTRAINT fk_shift_closings_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_shift_closings_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_shift_closings_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_shift_closings_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS ix_shift_closings_date ON finance.shift_closings (branch_id, closing_date DESC) WHERE deleted_at IS NULL;

-- =====================================================================
-- sales.invoices / invoice_lines: hóa đơn mua bán (dòng bán là món có tem trong kho; không bán âm).
-- =====================================================================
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
    sale_rule_id BIGINT NULL,                   -- hình thức bán = định khoản tự động (mặc định BTS)
    buy_rule_id BIGINT NULL,                    -- hình thức mua = định khoản tự động (mặc định MTS)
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
    transfer_method_id BIGINT NULL,             -- hình thức thanh toán nhận / trả phần chuyển khoản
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
    CONSTRAINT fk_invoices_sale_rule FOREIGN KEY (sale_rule_id) REFERENCES finance.posting_rules(id) ON DELETE RESTRICT,
    CONSTRAINT fk_invoices_buy_rule FOREIGN KEY (buy_rule_id) REFERENCES finance.posting_rules(id) ON DELETE RESTRICT,
    CONSTRAINT fk_invoices_transfer_method FOREIGN KEY (transfer_method_id) REFERENCES finance.payment_methods(id) ON DELETE RESTRICT,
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

-- =====================================================================
-- common.table_wiki: sổ tay các bảng — tên bảng và tác dụng / nội dung, tiếng Việt và tiếng Anh.
-- Thêm bảng mới thì thêm một dòng vào danh sách bên dưới (chạy lại file sẽ cập nhật nội dung).
-- View common.v_table_wiki_missing (views.sql) liệt kê các bảng chưa có dòng trong wiki.
-- =====================================================================
CREATE TABLE IF NOT EXISTS common.table_wiki (
    schema_name VARCHAR(63) NOT NULL,
    table_name VARCHAR(63) NOT NULL,
    description_vi TEXT NOT NULL,               -- tác dụng, nội dung bảng (tiếng Việt)
    description_en TEXT NOT NULL,               -- purpose and content (English)
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT pk_table_wiki PRIMARY KEY (schema_name, table_name)
);
-- Database đã chạy bản trước còn cột tên gọi: bỏ đi.
ALTER TABLE common.table_wiki DROP COLUMN IF EXISTS title_vi, DROP COLUMN IF EXISTS title_en;

INSERT INTO common.table_wiki (schema_name, table_name, description_vi, description_en) VALUES
('auth', 'accounts',
 'Tài khoản đăng nhập của nhân viên: tên đăng nhập (không trùng, không phân biệt hoa thường), mật khẩu đã băm, trạng thái (đang dùng / bị khóa / vô hiệu), lần đăng nhập cuối.',
 'Staff login accounts: username (unique, case-insensitive), hashed password, status (active / locked / disabled), last login time.'),
('auth', 'account_profiles',
 'Thông tin cá nhân của mỗi tài khoản (1-1): họ tên, email, điện thoại, giới tính, ngày sinh, địa chỉ, ảnh đại diện. Họ tên được dùng làm "Người tạo" / "Người sửa".',
 'Personal details of each account (one-to-one): full name, email, phone, gender, birth date, address, avatar. The full name is shown as "Created by" / "Updated by".'),
('media', 'images',
 'File ảnh đã tải lên (ảnh đại diện, ảnh hàng hóa, ảnh căn cước): nơi lưu (máy chủ / S3), đường dẫn, loại file, dung lượng.',
 'Uploaded image files (avatars, product photos, ID card photos): storage provider (local / S3), URL, MIME type, size.'),
('organization', 'branches',
 'Các cửa hàng / chi nhánh: mã, tên, liên hệ, mã số thuế. Chỉ một chi nhánh chính. Kho, nhóm hàng, hàng hóa, khách hàng, nhà cung cấp đều thuộc một chi nhánh.',
 'Shops / branches: code, name, contact details, tax code. Exactly one main branch. Warehouses, product groups, products, customers and suppliers each belong to a branch.'),
('inventory', 'warehouse_groups',
 'Nhóm để gom các kho (ví dụ: kho trưng bày, kho két). Dùng chung cho mọi chi nhánh.',
 'Groups that organise warehouses (e.g. display cases, safe). Shared by all branches.'),
('inventory', 'warehouses',
 'Các kho của chi nhánh, nơi chứa hàng: mã, tên, địa chỉ, nhóm kho.',
 'Storage locations of a branch where goods are kept: code, name, address, group.'),
('inventory', 'receipts',
 'Phiếu nhập hàng: số phiếu (PN<năm tháng>-<số>, theo chi nhánh, không dùng lại), ngày nhập, kho nhập, nhà cung cấp, tổng tiền vốn và số tiền đã trả nhà cung cấp (tiền mặt, chuyển khoản); còn nợ = tổng − đã trả.',
 'Goods receipts: receipt number (PN<year month>-<seq>, per branch, never reused), date, receiving warehouse, supplier, total capital cost and the amount paid to the supplier (cash, transfer); debt = total − paid.'),
('inventory', 'receipt_lines',
 'Dòng của phiếu nhập: mỗi dòng là một món hàng được tạo và nhập kho bởi phiếu, kèm thứ tự dòng và tiền vốn lúc nhập. Mỗi món chỉ thuộc một phiếu nhập.',
 'Receipt lines: each line is one product created and received into stock by the receipt, with its line number and capital cost at receipt time. A product belongs to one receipt only.'),
('inventory', 'issues',
 'Phiếu xuất kho: số phiếu (XK<năm tháng>-<số>, theo chi nhánh), ngày, lý do (trả nhà cung cấp, đem nấu / chế tác, hư hỏng / mất, khác), nhà cung cấp nhận hàng. Món xuất chuyển sang trạng thái đã xuất; xóa phiếu thì món trở lại kho cũ.',
 'Goods issues: issue number (XK<year month>-<seq>, per branch), date, reason (return to supplier, melt / remake, damaged / lost, other), receiving supplier. Issued products become ISSUED; deleting the issue puts them back in their warehouse.'),
('inventory', 'issue_lines',
 'Dòng phiếu xuất: món xuất, kho món nằm trước khi xuất, tiền vốn lúc xuất.',
 'Issue lines: the product issued, the warehouse it was in before, its capital cost at issue time.'),
('inventory', 'transfers',
 'Phiếu chuyển kho trong một chi nhánh: số phiếu (CK<năm tháng>-<số>), ngày, kho nhận. Các món của phiếu chuyển sang kho nhận.',
 'Stock transfers within a branch: number (CK<year month>-<seq>), date, receiving warehouse. The products move to that warehouse.'),
('inventory', 'transfer_lines',
 'Dòng phiếu chuyển kho: món được chuyển và kho món nằm trước khi chuyển.',
 'Transfer lines: the product moved and the warehouse it came from.'),
('inventory', 'stocktakes',
 'Phiếu kiểm kho: số phiếu (KK<năm tháng>-<số>), ngày, kho được kiểm (trống = cả chi nhánh), số món sổ sách, khớp, thiếu, thừa. Chỉ ghi nhận, không tự điều chỉnh kho.',
 'Stock counts: number (KK<year month>-<seq>), date, warehouse counted (empty = whole branch), book count, found, missing and extra. Recorded only; stock is not adjusted.'),
('inventory', 'stocktake_lines',
 'Dòng kiểm kho: từng món với kết quả khớp (FOUND), thiếu (MISSING) hoặc thừa (EXTRA) và kho sổ sách ghi cho món.',
 'Stock count lines: each product with its result FOUND, MISSING or EXTRA and the warehouse on the books.'),
('finance', 'accounts',
 'Hệ thống tài khoản kế toán (cây nhiều cấp): số hiệu, tên, tài khoản mẹ, theo dõi sổ cái / công nợ. Dùng chung mọi chi nhánh; dữ liệu ban đầu lấy từ gold_chuan.',
 'Chart of accounts (multi-level tree): number, name, parent account, ledger / receivable-payable tracking. Shared by all branches; initial data from gold_chuan.'),
('finance', 'posting_rules',
 'Định khoản tự động: mã (BTS bán trả sau, MTS mua trả sau, CK chuyển khoản…) gắn với một tài khoản. Là "hình thức bán / mua" chọn trên hóa đơn; dùng cho hình thức thanh toán và phiếu thu chi.',
 'Automatic posting rules: a code (BTS sell on credit, MTS buy on credit, CK transfer…) linked to an account. They are the sale / purchase methods picked on invoices and are used by payment methods and cash vouchers.'),
('finance', 'payment_methods',
 'Hình thức thanh toán: tiền mặt và các tài khoản ngân hàng (ngân hàng, số tài khoản, chủ tài khoản), mỗi hình thức gắn một định khoản tự động. Cấu hình ở Quản trị.',
 'Payment methods: cash and bank accounts (bank, account number, holder), each linked to a posting rule. Configured under Administration.'),
('finance', 'cash_vouchers',
 'Phiếu thu / phiếu chi của chi nhánh: số phiếu (PT / PC<năm tháng>-<số>), ngày, hình thức thanh toán, định khoản đối ứng, số tiền, người nộp / nhận, lý do.',
 'Cash receipts / payments of a branch: number (PT / PC<year month>-<seq>), date, payment method, offsetting posting rule, amount, payer / payee, reason.'),
('finance', 'shift_closings',
 'Chốt ca: tổng hợp tiền mặt / chuyển khoản của hóa đơn và phiếu thu chi trong ngày của chi nhánh, tiền mặt theo sổ, tiền mặt đếm thực tế và chênh lệch.',
 'Shift closings: totals of cash / transfers from the day''s invoices and cash vouchers of a branch, expected cash, counted cash and the difference.'),
('sales', 'invoices',
 'Hóa đơn mua bán tại quầy: số hóa đơn (HD<năm tháng>-<số>, theo chi nhánh, không dùng lại), ngày, khách hàng, nhân viên, kho bán / kho mua, tiền bán, tiền mua vào, chiết khấu, trừ hao, số khách phải trả (âm = cửa hàng trả khách), tiền mặt và chuyển khoản.',
 'Counter sales invoices: invoice number (HD<year month>-<seq>, per branch, never reused), date, customer, staff, selling / buying warehouse, sales amount, buy-in amount, discount, wastage, net amount due (negative = the shop pays the customer), cash and transfer.'),
('sales', 'invoice_lines',
 'Dòng hóa đơn: dòng bán (SELL) là một món có tem đang trong kho, lưu hóa đơn thì món chuyển sang đã bán; không bán được món đã bán hoặc không còn trong kho. Dòng mua vào (BUY) là vàng khách bán lại. Lưu tuổi vàng, trọng lượng, đơn giá, tiền công, tiền đá, thành tiền lúc lập.',
 'Invoice lines: a SELL line is one tagged product in stock, which becomes sold when the invoice is saved; a product already sold or out of stock cannot be sold. A BUY line is gold bought back from the customer. Gold type, weights, unit price, labor, stone fee and amount are kept as at the time of sale.'),
('catalog', 'units',
 'Đơn vị tính của hàng hóa: Chiếc, Đôi, Bộ, Miếng, Chỉ… Dùng chung cho mọi chi nhánh. Không xóa được khi còn hàng dùng.',
 'Units products are counted in: piece, pair, set, bar, chỉ… Shared by all branches. Cannot be deleted while products use it.'),
('catalog', 'gold_types',
 'Các loại vàng / bạc theo hàm lượng: 9999, 98, 18K, 14K, 10K, bạc… với hàm lượng phần nghìn. Giá nằm ở bảng gold_prices.',
 'Gold / silver grades by purity: 9999, 98, 18K, 14K, 10K, silver… with purity in per mille. Prices are kept in gold_prices.'),
('catalog', 'gold_prices',
 'Lịch sử giá mua vào / bán ra (lẻ và sỉ) của từng tuổi vàng, đồng / chỉ. Mỗi lần đổi giá thêm một dòng, không sửa dòng cũ. Giá hiện tại xem ở view v_current_gold_prices; dữ liệu cũ dùng cho biểu đồ giá.',
 'Price history of each gold type: retail and wholesale buy / sell prices in VND per chỉ. A price change adds a new row; old rows are never edited. Current prices are in the view v_current_gold_prices; history feeds the price chart.'),
('catalog', 'product_groups',
 'Cây nhóm hàng nhiều cấp (Vàng ta > Nhẫn trơn…), dùng chung cho mọi chi nhánh: đầu mã cho hàng mới, cách tính giá bán, tuổi vàng gợi ý.',
 'Multi-level product group tree (e.g. Gold > Plain rings), shared by all branches: code prefix for new products, pricing method, suggested gold type.'),
('catalog', 'products',
 'Danh mục hàng hóa: mỗi dòng là một món hàng có tem. Gồm mã hàng, mã phụ, mã vạch, tên, nhóm, tuổi vàng, đơn vị tính, trọng lượng (tổng, đá, vàng), giá bán (tiền công, tiền đá, giá bán), vốn (giá mua vào, công gốc, đá gốc, tiền vốn), trạng thái (chưa nhập kho / trong kho / đã bán), kho đang chứa, lần in tem.',
 'Product catalog: each row is one tagged item. Holds code, sub-code, barcode, name, group, gold type, unit, weights (total, stone, gold), selling side (labor fee, stone fee, sell price), cost side (purchase price, cost labor fee, cost stone fee, capital cost), status (draft / in stock / sold), current warehouse, last tag print.'),
('partner', 'customer_groups',
 'Nhóm để phân loại khách hàng (khách lẻ, khách sỉ, khách thân thiết…). Dùng chung cho mọi chi nhánh.',
 'Groups that classify customers (retail, wholesale, loyal…). Shared by all branches.'),
('partner', 'customers',
 'Khách mua / bán vàng: mã (mặc định là số điện thoại), họ tên, tên khác, liên hệ, số căn cước và ảnh hai mặt, mã số thuế, ghi chú.',
 'Customers who buy or sell gold: code (defaults to phone number), full name, other name, contact details, ID card number and photos of both sides, tax code, notes.'),
('partner', 'supplier_groups',
 'Nhóm để phân loại nhà cung cấp (xưởng chế tác, công ty vàng…). Dùng chung cho mọi chi nhánh.',
 'Groups that classify suppliers (workshops, gold companies…). Shared by all branches.'),
('partner', 'suppliers',
 'Nơi cung cấp hàng: mã, tên, người liên hệ, điện thoại, địa chỉ, mã số thuế, ghi chú.',
 'Where goods come from: code, name, contact person, phone, address, tax code, notes.'),
('common', 'table_wiki',
 'Bảng này: tên và tác dụng của từng bảng trong database, bằng tiếng Việt và tiếng Anh.',
 'This table: the name and purpose of every table in the database, in Vietnamese and English.')
ON CONFLICT (schema_name, table_name) DO UPDATE
SET description_vi = EXCLUDED.description_vi,
    description_en = EXCLUDED.description_en,
    updated_at = now();
