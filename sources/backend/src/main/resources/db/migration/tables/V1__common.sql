-- =====================================================================
-- V1 common: phần dùng chung cho mọi schema.
-- Cần PostgreSQL 18+ (uuidv7()).
--
-- Cách xếp migration (Flyway quét cả thư mục con của db/migration):
--   tables/   V<số>__<nghiệp vụ>.sql  chạy MỘT lần, theo thứ tự số.
--             Đã chạy rồi thì KHÔNG sửa; muốn đổi bảng thì thêm file số tiếp theo.
--   objects/  R__<tên>.sql            hàm, view, trigger, dữ liệu wiki:
--             Flyway chạy lại mỗi khi nội dung file đổi, sau tất cả file V.
--
-- Quy ước đặt tên
--   * Schema theo nghiệp vụ: common, auth, media, organization, inventory, catalog, partner.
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

CREATE SCHEMA IF NOT EXISTS common;  -- kiểu dữ liệu, hàm và bảng dùng chung

DO $$ BEGIN CREATE TYPE common.gender AS ENUM ('male', 'female', 'other'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
