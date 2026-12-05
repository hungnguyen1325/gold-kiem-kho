-- =====================================================================
-- V3 media: file ảnh (ảnh đại diện, ảnh hàng hóa, ảnh căn cước).
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS media;

DO $$ BEGIN CREATE TYPE media.storage_provider AS ENUM ('local', 's3'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS media.images (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    provider media.storage_provider NOT NULL DEFAULT 'local',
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

-- Ảnh đại diện của hồ sơ tài khoản (bảng tạo ở V2, trước khi có media.images).
ALTER TABLE auth.account_profiles
    ADD CONSTRAINT fk_account_profiles_avatar_image FOREIGN KEY (avatar_image_id) REFERENCES media.images(id) ON DELETE SET NULL;
