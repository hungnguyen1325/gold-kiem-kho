-- =====================================================================
-- V6 partner: khách hàng, nhà cung cấp và nhóm của chúng.
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS partner;

CREATE TABLE IF NOT EXISTS partner.customer_groups (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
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
    CONSTRAINT uq_customer_groups_branch_id UNIQUE (branch_id, id),
    CONSTRAINT fk_customer_groups_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_customer_groups_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_customer_groups_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_customer_groups_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_customer_groups_code ON partner.customer_groups (branch_id, code) WHERE deleted_at IS NULL;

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
    CONSTRAINT fk_customers_group FOREIGN KEY (branch_id, group_id) REFERENCES partner.customer_groups(branch_id, id) ON DELETE RESTRICT,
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
    branch_id BIGINT NOT NULL,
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
    CONSTRAINT uq_supplier_groups_branch_id UNIQUE (branch_id, id),
    CONSTRAINT fk_supplier_groups_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_supplier_groups_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_supplier_groups_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_supplier_groups_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_supplier_groups_code ON partner.supplier_groups (branch_id, code) WHERE deleted_at IS NULL;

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
    CONSTRAINT fk_suppliers_group FOREIGN KEY (branch_id, group_id) REFERENCES partner.supplier_groups(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_suppliers_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_suppliers_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_suppliers_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_suppliers_code ON partner.suppliers (branch_id, code) WHERE deleted_at IS NULL;
