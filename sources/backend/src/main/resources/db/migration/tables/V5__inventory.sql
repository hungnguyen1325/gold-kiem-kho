-- =====================================================================
-- V5 inventory: nhóm kho và kho.
-- Bảng thuộc chi nhánh có UNIQUE (branch_id, id) để khóa ngoại kép (branch_id, x_id)
-- bảo đảm bảng con chỉ trỏ tới dòng cùng chi nhánh (cách này dùng ở mọi schema).
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS inventory;

CREATE TABLE IF NOT EXISTS inventory.warehouse_groups (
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
    CONSTRAINT pk_warehouse_groups PRIMARY KEY (id),
    CONSTRAINT uq_warehouse_groups_uuid UNIQUE (uuid),
    CONSTRAINT uq_warehouse_groups_branch_id UNIQUE (branch_id, id),
    CONSTRAINT fk_warehouse_groups_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_warehouse_groups_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_warehouse_groups_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_warehouse_groups_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_warehouse_groups_code ON inventory.warehouse_groups (branch_id, code) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS inventory.warehouses (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    group_id BIGINT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    address VARCHAR(500) NULL,
    description VARCHAR(500) NULL,
    is_default BOOLEAN NOT NULL DEFAULT false,  -- kho mặc định của chi nhánh (chỉ một)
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
    CONSTRAINT fk_warehouses_group FOREIGN KEY (branch_id, group_id) REFERENCES inventory.warehouse_groups(branch_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_warehouses_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_warehouses_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_warehouses_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_warehouses_code ON inventory.warehouses (branch_id, code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_warehouses_default ON inventory.warehouses (branch_id) WHERE is_default AND deleted_at IS NULL;
