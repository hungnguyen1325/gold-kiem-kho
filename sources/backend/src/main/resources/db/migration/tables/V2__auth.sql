-- =====================================================================
-- V2 auth: tài khoản đăng nhập và hồ sơ nhân viên.
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS auth;

DO $$ BEGIN CREATE TYPE auth.account_status AS ENUM ('active', 'locked', 'disabled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS auth.accounts (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    username VARCHAR(100) NOT NULL,
    password VARCHAR(255) NOT NULL,         -- chỉ lưu chuỗi băm (argon2/bcrypt), không lưu mật khẩu
    status auth.account_status NOT NULL DEFAULT 'active',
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

-- Hồ sơ 1-1 với tài khoản: xóa theo tài khoản, nên không có deleted_at riêng.
CREATE TABLE IF NOT EXISTS auth.account_profiles (
    account_id BIGINT NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NULL,
    phone VARCHAR(20) NULL,
    gender common.gender NULL,
    birth_date DATE NULL,
    address VARCHAR(500) NULL,
    avatar_image_id BIGINT NULL,                -- khóa ngoại tới media.images: thêm ở V3__media.sql
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    CONSTRAINT pk_account_profiles PRIMARY KEY (account_id),
    CONSTRAINT fk_account_profiles_account FOREIGN KEY (account_id) REFERENCES auth.accounts(id) ON DELETE CASCADE,
    CONSTRAINT fk_account_profiles_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_account_profiles_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
