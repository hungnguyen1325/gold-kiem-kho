-- =====================================================================
-- View cho các bảng ở tables/. Chạy sau các migration V (Flyway tự sắp).
-- Migration lặp lại: Flyway chạy lại file này mỗi khi nội dung đổi (CREATE OR REPLACE).
-- Đặt tên: v_<nội dung>.
-- =====================================================================

-- ---------------------------------------------------------------------
-- catalog: giá hiện tại của từng tuổi vàng = dòng giá mới nhất đã có hiệu lực.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW catalog.v_current_gold_prices AS
SELECT DISTINCT ON (p.gold_type_id)
       p.gold_type_id, t.code, t.name, t.purity, t.sort_order,
       p.retail_buy_price, p.retail_sell_price, p.wholesale_buy_price, p.wholesale_sell_price,
       p.effective_at
FROM catalog.gold_prices p
JOIN catalog.gold_types t ON t.id = p.gold_type_id
WHERE t.deleted_at IS NULL AND p.effective_at <= now()
ORDER BY p.gold_type_id, p.effective_at DESC;

-- ---------------------------------------------------------------------
-- common: bảng có trong database nhưng chưa được ghi vào common.table_wiki.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW common.v_table_wiki_missing AS
SELECT t.table_schema AS schema_name, t.table_name
FROM information_schema.tables t
LEFT JOIN common.table_wiki w ON w.schema_name = t.table_schema AND w.table_name = t.table_name
WHERE t.table_type = 'BASE TABLE'
  AND t.table_schema IN ('common', 'auth', 'media', 'organization', 'inventory', 'catalog', 'partner', 'finance', 'sales')
  AND w.table_name IS NULL;
