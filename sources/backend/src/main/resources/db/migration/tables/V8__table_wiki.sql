CREATE TABLE IF NOT EXISTS common.table_wiki (
    schema_name VARCHAR(63) NOT NULL,
    table_name VARCHAR(63) NOT NULL,
    description_vi TEXT NOT NULL,               -- tác dụng, nội dung bảng (tiếng Việt)
    description_en TEXT NOT NULL,               -- purpose and content (English)
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT pk_table_wiki PRIMARY KEY (schema_name, table_name)
);
