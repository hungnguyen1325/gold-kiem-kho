-- =====================================================================
-- V13 enum: giá trị viết HOA, khớp tên enum Java (@Enumerated(STRING), không cần converter).
--   Đổi tên giá trị giữ nguyên OID nên default, CHECK và dữ liệu cũ tự theo.
-- =====================================================================

ALTER TYPE common.gender RENAME VALUE 'male' TO 'MALE';
ALTER TYPE common.gender RENAME VALUE 'female' TO 'FEMALE';
ALTER TYPE common.gender RENAME VALUE 'other' TO 'OTHER';

ALTER TYPE media.storage_provider RENAME VALUE 'local' TO 'LOCAL';
ALTER TYPE media.storage_provider RENAME VALUE 's3' TO 'S3';

ALTER TYPE catalog.pricing_method RENAME VALUE 'gold_weight' TO 'GOLD_WEIGHT';
ALTER TYPE catalog.pricing_method RENAME VALUE 'total_weight' TO 'TOTAL_WEIGHT';
ALTER TYPE catalog.pricing_method RENAME VALUE 'fixed_price' TO 'FIXED_PRICE';

ALTER TYPE catalog.product_status RENAME VALUE 'draft' TO 'DRAFT';
ALTER TYPE catalog.product_status RENAME VALUE 'in_stock' TO 'IN_STOCK';
ALTER TYPE catalog.product_status RENAME VALUE 'sold' TO 'SOLD';
