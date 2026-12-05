-- =====================================================================
-- Hàm nghiệp vụ (function PostgreSQL) cho các bảng ở tables/.
-- Migration lặp lại: Flyway chạy lại file này mỗi khi nội dung đổi (CREATE OR REPLACE).
-- Mỗi function chạy trong transaction của backend: lỗi ở bất kỳ câu nào -> rollback hết.
-- updated_at do trigger common.fn_touch_updated_at (R__triggers.sql) tự cập nhật.
-- =====================================================================

-- ---------------------------------------------------------------------
-- auth: tạo tài khoản + hồ sơ. p_password là chuỗi đã băm. Trả về id tài khoản.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION auth.fn_account_create(
    p_username        VARCHAR,
    p_password        VARCHAR,
    p_status          auth.account_status,
    p_full_name       VARCHAR,
    p_email           VARCHAR,
    p_phone           VARCHAR,
    p_gender          common.gender,
    p_birth_date      DATE,
    p_address         VARCHAR,
    p_avatar_image_id BIGINT,
    p_user_id         BIGINT
) RETURNS BIGINT
LANGUAGE plpgsql AS $$
DECLARE
    v_id BIGINT;
BEGIN
    INSERT INTO auth.accounts (username, password, status, created_by, updated_by)
    VALUES (p_username, p_password, p_status, p_user_id, p_user_id)
    RETURNING id INTO v_id;

    INSERT INTO auth.account_profiles (account_id, full_name, email, phone, gender, birth_date, address, avatar_image_id,
                                       created_by, updated_by)
    VALUES (v_id, p_full_name, p_email, p_phone, p_gender, p_birth_date, p_address, p_avatar_image_id,
            p_user_id, p_user_id);

    RETURN v_id;
END;
$$;

-- ---------------------------------------------------------------------
-- auth: sửa tài khoản + hồ sơ. p_password = NULL -> giữ mật khẩu cũ.
-- Trả về số tài khoản được sửa (0 = không tìm thấy).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION auth.fn_account_update(
    p_id              BIGINT,
    p_username        VARCHAR,
    p_password        VARCHAR,
    p_status          auth.account_status,
    p_full_name       VARCHAR,
    p_email           VARCHAR,
    p_phone           VARCHAR,
    p_gender          common.gender,
    p_birth_date      DATE,
    p_address         VARCHAR,
    p_avatar_image_id BIGINT,
    p_user_id         BIGINT
) RETURNS INT
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE auth.accounts
    SET username      = p_username,
        password      = COALESCE(p_password, password),
        status        = p_status,
        updated_by    = p_user_id
    WHERE id = p_id AND deleted_at IS NULL;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    INSERT INTO auth.account_profiles (account_id, full_name, email, phone, gender, birth_date, address, avatar_image_id,
                                       created_by, updated_by)
    VALUES (p_id, p_full_name, p_email, p_phone, p_gender, p_birth_date, p_address, p_avatar_image_id, p_user_id, p_user_id)
    ON CONFLICT (account_id) DO UPDATE
    SET full_name       = EXCLUDED.full_name,
        email           = EXCLUDED.email,
        phone           = EXCLUDED.phone,
        gender          = EXCLUDED.gender,
        birth_date      = EXCLUDED.birth_date,
        address         = EXCLUDED.address,
        avatar_image_id = EXCLUDED.avatar_image_id,
        updated_by      = p_user_id;

    RETURN 1;
END;
$$;

-- ---------------------------------------------------------------------
-- catalog: danh mục hàng hóa, kèm nhóm, tuổi vàng, kho, nhà cung cấp, người tạo / sửa.
-- Tham số lọc = NULL -> bỏ qua. p_group_id lấy cả các nhóm con.
-- total_count = tổng số dòng (để phân trang).
-- ---------------------------------------------------------------------
-- Đổi cột trả về thì phải xóa hàm cũ trước (CREATE OR REPLACE không đổi được kiểu kết quả).
DROP FUNCTION IF EXISTS catalog.fn_product_search(BIGINT, BIGINT, VARCHAR, INT, BIGINT);
DROP FUNCTION IF EXISTS catalog.fn_product_search(BIGINT, BIGINT, catalog.product_status, VARCHAR, INT, BIGINT);
CREATE OR REPLACE FUNCTION catalog.fn_product_search(
    p_branch_id BIGINT,
    p_group_id  BIGINT,
    p_status    catalog.product_status,
    p_keyword   VARCHAR,
    p_limit     INT,
    p_offset    BIGINT
) RETURNS TABLE (
    id              BIGINT,
    uuid            UUID,
    branch_id       BIGINT,
    code            VARCHAR,
    sub_code        VARCHAR,
    barcode         VARCHAR,
    name            VARCHAR,
    unit_id         BIGINT,
    unit_name       VARCHAR,
    group_id        BIGINT,
    group_name      VARCHAR,
    pricing_method  TEXT,
    gold_type_id    BIGINT,
    gold_type_code  VARCHAR,
    warehouse_id    BIGINT,
    warehouse_name  VARCHAR,
    supplier_id     BIGINT,
    supplier_name   VARCHAR,
    image_id        BIGINT,
    total_weight    NUMERIC,
    stone_weight    NUMERIC,
    gold_weight     NUMERIC,
    labor_fee       NUMERIC,
    stone_fee       NUMERIC,
    sell_price      NUMERIC,
    purchase_price  NUMERIC,
    cost_labor_fee  NUMERIC,
    cost_stone_fee  NUMERIC,
    capital_cost    NUMERIC,
    status          TEXT,
    tag_printed_at  TIMESTAMPTZ,
    created_at      TIMESTAMPTZ,
    created_by_name VARCHAR,
    updated_at      TIMESTAMPTZ,
    updated_by_name VARCHAR,
    total_count     BIGINT
)
LANGUAGE sql STABLE AS $$
    WITH RECURSIVE groups AS (
        SELECT g.id FROM catalog.product_groups g WHERE g.id = p_group_id
        UNION ALL
        SELECT c.id FROM catalog.product_groups c JOIN groups ON c.parent_id = groups.id WHERE c.deleted_at IS NULL
    )
    SELECT p.id, p.uuid, p.branch_id, p.code, p.sub_code, p.barcode, p.name, p.unit_id, u.name,
           p.group_id, g.name, g.pricing_method::TEXT,
           p.gold_type_id, t.code,
           p.warehouse_id, w.name,
           p.supplier_id, s.name,
           p.image_id,
           p.total_weight, p.stone_weight, p.gold_weight,
           p.labor_fee, p.stone_fee, p.sell_price,
           p.purchase_price, p.cost_labor_fee, p.cost_stone_fee, p.capital_cost,
           p.status::TEXT, p.tag_printed_at,
           p.created_at, cp.full_name, p.updated_at, up.full_name,
           COUNT(*) OVER ()
    FROM catalog.products p
    JOIN catalog.product_groups g ON g.id = p.group_id
    JOIN catalog.gold_types t ON t.id = p.gold_type_id
    JOIN catalog.units u ON u.id = p.unit_id
    LEFT JOIN inventory.warehouses w ON w.id = p.warehouse_id
    LEFT JOIN partner.suppliers s ON s.id = p.supplier_id
    LEFT JOIN auth.account_profiles cp ON cp.account_id = p.created_by
    LEFT JOIN auth.account_profiles up ON up.account_id = p.updated_by
    WHERE p.deleted_at IS NULL
      AND (p_branch_id IS NULL OR p.branch_id = p_branch_id)
      AND (p_group_id IS NULL OR p.group_id IN (SELECT groups.id FROM groups))
      AND (p_status IS NULL OR p.status = p_status)
      AND (p_keyword IS NULL
           OR p.code ILIKE '%' || p_keyword || '%'
           OR p.barcode ILIKE '%' || p_keyword || '%'
           OR p.name ILIKE '%' || p_keyword || '%')
    ORDER BY p.id DESC
    LIMIT p_limit OFFSET p_offset;
$$;
