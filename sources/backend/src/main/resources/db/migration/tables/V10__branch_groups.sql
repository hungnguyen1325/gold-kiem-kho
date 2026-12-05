-- =====================================================================
-- V10 organization: nhóm chi nhánh nhiều cấp (vd. Miền Nam › TP.HCM) và nhóm của mỗi chi nhánh.
-- =====================================================================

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
-- Tên nhóm không trùng (không phân biệt hoa thường) trong cùng một nhóm cha.
CREATE UNIQUE INDEX IF NOT EXISTS uq_branch_groups_name ON organization.branch_groups (COALESCE(parent_id, 0), lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_branch_groups_parent ON organization.branch_groups (parent_id);

-- Chi nhánh thuộc một nhóm (NULL = chưa phân nhóm).
ALTER TABLE organization.branches ADD COLUMN IF NOT EXISTS group_id BIGINT NULL;
ALTER TABLE organization.branches
    ADD CONSTRAINT fk_branches_group FOREIGN KEY (group_id) REFERENCES organization.branch_groups(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS ix_branches_group ON organization.branches (group_id);
