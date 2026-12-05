-- =====================================================================
--  Seed lịch sử giá vàng cho biểu đồ "Tăng trưởng giá vàng" (Tổng quan)
-- =====================================================================
-- Mục đích: mỗi tuổi vàng hiện chỉ có 1–2 mốc giá nên biểu đồ gần như
-- một điểm. Script này tạo thêm 89 mốc giá/ngày cho 89 ngày gần nhất,
-- xuất phát từ chính giá đang áp dụng hôm nay (không sửa giá hiện tại).
--
--   * Giá hôm nay giữ nguyên (dòng mới nhất của mỗi tuổi vàng).
--   * Các mốc cũ thấp hơn theo xu hướng tăng ~7,5% / 90 ngày, có dao động
--     tuần/tháng nhẹ để đường biểu đồ tự nhiên.
--   * Chênh lệch mua–bán giữ như giá hiện tại.
--
-- Đây là dữ liệu tạo thêm để xem biểu đồ, không phải giá thị trường thật.
-- Mọi dòng tạo bởi script được ghi vào catalog.gold_prices_seed_log để
-- hoàn tác dễ dàng (xem cuối file).
--
-- Chạy:
--   "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h localhost -U postgres ^
--       -d GoldKiemKho -f seed_price_history.sql
-- =====================================================================

SET TIME ZONE 'Asia/Ho_Chi_Minh';

-- 0) Sao lưu bảng giá trước khi sửa (chỉ tạo một lần).
CREATE TABLE IF NOT EXISTS catalog.gold_prices_bak_20261205 AS
SELECT * FROM catalog.gold_prices;

-- Bảng đánh dấu các dòng do script này tạo (phục vụ hoàn tác).
CREATE TABLE IF NOT EXISTS catalog.gold_prices_seed_log (
    price_id  BIGINT PRIMARY KEY REFERENCES catalog.gold_prices(id) ON DELETE CASCADE,
    seeded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1) Xóa các dòng giá nhập thử (0 đồng / 777.777 / 8.888.888) để biểu đồ
--    không bị kéo lệch. Chỉ xóa khi vẫn còn dòng giá thật mới hơn.
DELETE FROM catalog.gold_prices p
WHERE (p.retail_buy_price IN (0, 777777, 8888888)
    OR p.retail_sell_price IN (0, 777777, 8888888))
  AND p.effective_at < (
      SELECT max(p2.effective_at)
      FROM catalog.gold_prices p2
      WHERE p2.gold_type_id = p.gold_type_id
  );

-- 2) Tạo lịch sử 89 ngày gần nhất cho từng tuổi vàng.
DO $$
DECLARE
    t      RECORD;
    d      INT;
    s0     NUMERIC;   -- giá bán lẻ hiện tại
    gap_b  NUMERIC;   -- chênh lệch bán lẻ - mua lẻ
    gap_wb NUMERIC;   -- chênh lệch bán lẻ - mua sỉ
    gap_ws NUMERIC;   -- chênh lệch bán lẻ - bán sỉ
    step   NUMERIC;   -- bước làm tròn
    f      DOUBLE PRECISION;
    sell   NUMERIC;
    buy    NUMERIC;
    wbuy   NUMERIC;
    wsell  NUMERIC;
    new_id BIGINT;
BEGIN
    FOR t IN
        SELECT DISTINCT ON (gold_type_id)
               gold_type_id,
               retail_buy_price      AS b,
               retail_sell_price     AS s,
               wholesale_buy_price   AS wb,
               wholesale_sell_price  AS ws
        FROM catalog.gold_prices
        ORDER BY gold_type_id, effective_at DESC
    LOOP
        IF t.s <= 0 OR t.b <= 0 THEN
            CONTINUE;
        END IF;

        s0     := t.s;
        gap_b  := t.s - t.b;
        gap_wb := t.s - t.wb;
        gap_ws := t.s - t.ws;
        step   := CASE WHEN s0 >= 1000000 THEN 10000
                       WHEN s0 >= 100000  THEN 1000
                       ELSE 500 END;

        FOR d IN 1..89 LOOP
            -- 1 ở hôm nay → ~0,925 ở 89 ngày trước, cộng dao động nhẹ.
            f := 1
                 - 0.075 * d / 89.0
                 + 0.0060 * sin(2 * pi() * d / 31.0)
                 + 0.0025 * sin(2 * pi() * d / 7.0)
                 + 0.0015 * sin((d * 1.7 + t.gold_type_id)::float8);

            sell  := GREATEST(step, round(s0 * f / step) * step);
            buy   := GREATEST(0,    round((sell - gap_b)  / step) * step);
            wbuy  := GREATEST(0,    round((sell - gap_wb) / step) * step);
            wsell := GREATEST(0,    round((sell - gap_ws) / step) * step);

            INSERT INTO catalog.gold_prices
                (gold_type_id, retail_buy_price, retail_sell_price,
                 wholesale_buy_price, wholesale_sell_price, effective_at, created_by)
            VALUES
                (t.gold_type_id, buy, sell, wbuy, wsell,
                 ((CURRENT_DATE - d) + TIME '08:00') AT TIME ZONE 'Asia/Ho_Chi_Minh',
                 1)
            ON CONFLICT (gold_type_id, effective_at) DO NOTHING
            RETURNING id INTO new_id;

            IF new_id IS NOT NULL THEN
                INSERT INTO catalog.gold_prices_seed_log (price_id) VALUES (new_id);
            END IF;
        END LOOP;
    END LOOP;
END $$;

-- 3) Kiểm tra nhanh sau khi chạy.
SELECT g.code,
       count(*)                          AS rows,
       min(p.effective_at)::date         AS from_day,
       max(p.effective_at)::date         AS to_day,
       min(p.retail_sell_price)          AS min_sell,
       max(p.retail_sell_price)          AS max_sell
FROM catalog.gold_prices p
JOIN catalog.gold_types g ON g.id = p.gold_type_id
GROUP BY g.code
ORDER BY g.code;

-- =====================================================================
-- Hoàn tác (xóa toàn bộ dòng do script tạo, giữ nguyên giá thật):
--   DELETE FROM catalog.gold_prices
--   WHERE id IN (SELECT price_id FROM catalog.gold_prices_seed_log);
--   DROP TABLE IF EXISTS catalog.gold_prices_seed_log;
--
-- Khôi phục toàn bộ bảng giá như trước khi chạy:
--   DELETE FROM catalog.gold_prices;
--   INSERT INTO catalog.gold_prices
--   SELECT * FROM catalog.gold_prices_bak_20261205;
-- =====================================================================
