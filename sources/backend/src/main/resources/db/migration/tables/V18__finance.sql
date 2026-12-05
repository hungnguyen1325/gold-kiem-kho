-- =====================================================================
-- V18 finance: kế toán và thu chi.
--   accounts         hệ thống tài khoản (cây), dùng chung mọi chi nhánh.
--   posting_rules    định khoản tự động: mã (BTS, MTS, CK…) → tài khoản; là "hình thức bán / mua" trên hóa đơn.
--   payment_methods  hình thức thanh toán: tiền mặt và các tài khoản ngân hàng, mỗi hình thức gắn một định khoản.
--   cash_vouchers    phiếu thu / phiếu chi của chi nhánh.
--   shift_closings   chốt ca: tổng hợp tiền của hóa đơn và phiếu thu chi trong ngày, đối chiếu tiền mặt đếm thực tế.
-- Dữ liệu tài khoản và định khoản lấy từ gold_chuan (dmtk, dmnx).
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS finance;

CREATE TABLE IF NOT EXISTS finance.accounts (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    code VARCHAR(20) NOT NULL,                  -- số hiệu tài khoản: 111, 1111, 131…
    name VARCHAR(300) NOT NULL,
    parent_id BIGINT NULL,                      -- tài khoản mẹ
    is_ledger BOOLEAN NOT NULL DEFAULT FALSE,   -- theo dõi sổ cái
    is_debt BOOLEAN NOT NULL DEFAULT FALSE,     -- theo dõi công nợ
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_accounts PRIMARY KEY (id),
    CONSTRAINT uq_accounts_uuid UNIQUE (uuid),
    CONSTRAINT ck_accounts_parent CHECK (parent_id IS NULL OR parent_id <> id),
    CONSTRAINT fk_accounts_parent FOREIGN KEY (parent_id) REFERENCES finance.accounts(id) ON DELETE RESTRICT,
    CONSTRAINT fk_accounts_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_accounts_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_accounts_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_accounts_code ON finance.accounts (lower(code)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS finance.posting_rules (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    code VARCHAR(20) NOT NULL,                  -- BTS, MTS, BTM, CK…
    name VARCHAR(300) NOT NULL,
    account_id BIGINT NULL,                     -- tài khoản hạch toán
    use_sell BOOLEAN NOT NULL DEFAULT FALSE,    -- chọn được làm hình thức bán trên hóa đơn
    use_buy BOOLEAN NOT NULL DEFAULT FALSE,     -- chọn được làm hình thức mua trên hóa đơn
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_posting_rules PRIMARY KEY (id),
    CONSTRAINT uq_posting_rules_uuid UNIQUE (uuid),
    CONSTRAINT fk_posting_rules_account FOREIGN KEY (account_id) REFERENCES finance.accounts(id) ON DELETE RESTRICT,
    CONSTRAINT fk_posting_rules_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_posting_rules_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_posting_rules_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_posting_rules_code ON finance.posting_rules (lower(code)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS finance.payment_methods (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    code VARCHAR(20) NOT NULL,
    name VARCHAR(100) NOT NULL,                 -- hiện ở ô chọn: "Tiền mặt", "Vietcombank – 0123…"
    kind VARCHAR(10) NOT NULL,                  -- CASH: tiền mặt; BANK: tài khoản ngân hàng
    bank_name VARCHAR(100) NULL,
    account_number VARCHAR(50) NULL,
    account_holder VARCHAR(255) NULL,
    posting_rule_id BIGINT NULL,                -- định khoản tự động khi thu / chi qua hình thức này
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_payment_methods PRIMARY KEY (id),
    CONSTRAINT uq_payment_methods_uuid UNIQUE (uuid),
    CONSTRAINT ck_payment_methods_kind CHECK (kind IN ('CASH', 'BANK')),
    CONSTRAINT fk_payment_methods_rule FOREIGN KEY (posting_rule_id) REFERENCES finance.posting_rules(id) ON DELETE RESTRICT,
    CONSTRAINT fk_payment_methods_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_payment_methods_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_payment_methods_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_methods_code ON finance.payment_methods (lower(code)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS finance.cash_vouchers (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    voucher_no VARCHAR(30) NOT NULL,            -- PT2612-0001 (thu) / PC2612-0001 (chi), theo chi nhánh
    kind VARCHAR(10) NOT NULL,                  -- RECEIPT: phiếu thu; PAYMENT: phiếu chi
    voucher_date DATE NOT NULL DEFAULT CURRENT_DATE,
    payment_method_id BIGINT NOT NULL,          -- thu / chi bằng tiền mặt hay tài khoản ngân hàng nào
    posting_rule_id BIGINT NULL,                -- định khoản đối ứng (thu khác, chi khác…)
    amount NUMERIC(24, 6) NOT NULL,
    partner_name VARCHAR(255) NULL,             -- người nộp / người nhận
    reason VARCHAR(500) NOT NULL,               -- lý do thu / chi
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_cash_vouchers PRIMARY KEY (id),
    CONSTRAINT uq_cash_vouchers_uuid UNIQUE (uuid),
    CONSTRAINT ck_cash_vouchers_kind CHECK (kind IN ('RECEIPT', 'PAYMENT')),
    CONSTRAINT ck_cash_vouchers_amount CHECK (amount > 0),
    CONSTRAINT fk_cash_vouchers_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_cash_vouchers_method FOREIGN KEY (payment_method_id) REFERENCES finance.payment_methods(id) ON DELETE RESTRICT,
    CONSTRAINT fk_cash_vouchers_rule FOREIGN KEY (posting_rule_id) REFERENCES finance.posting_rules(id) ON DELETE RESTRICT,
    CONSTRAINT fk_cash_vouchers_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_cash_vouchers_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_cash_vouchers_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cash_vouchers_no ON finance.cash_vouchers (branch_id, voucher_no);
CREATE INDEX IF NOT EXISTS ix_cash_vouchers_date ON finance.cash_vouchers (branch_id, voucher_date DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS finance.shift_closings (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    uuid UUID NOT NULL DEFAULT uuidv7(),
    branch_id BIGINT NOT NULL,
    closing_date DATE NOT NULL,                 -- ngày của ca
    opening_cash NUMERIC(24, 6) NOT NULL DEFAULT 0,       -- tiền mặt đầu ca
    sales_cash_in NUMERIC(24, 6) NOT NULL DEFAULT 0,      -- hóa đơn: khách trả tiền mặt
    sales_cash_out NUMERIC(24, 6) NOT NULL DEFAULT 0,     -- hóa đơn: trả khách tiền mặt
    sales_transfer_in NUMERIC(24, 6) NOT NULL DEFAULT 0,  -- hóa đơn: khách chuyển khoản
    sales_transfer_out NUMERIC(24, 6) NOT NULL DEFAULT 0, -- hóa đơn: chuyển khoản trả khách
    voucher_cash_in NUMERIC(24, 6) NOT NULL DEFAULT 0,    -- phiếu thu tiền mặt
    voucher_cash_out NUMERIC(24, 6) NOT NULL DEFAULT 0,   -- phiếu chi tiền mặt
    expected_cash NUMERIC(24, 6) NOT NULL DEFAULT 0,      -- tiền mặt theo sổ = đầu ca + thu − chi
    counted_cash NUMERIC(24, 6) NOT NULL DEFAULT 0,       -- tiền mặt đếm thực tế
    difference NUMERIC(24, 6) NOT NULL DEFAULT 0,         -- thực tế − sổ (âm = thiếu)
    invoice_count INT NOT NULL DEFAULT 0,
    voucher_count INT NOT NULL DEFAULT 0,
    note VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by BIGINT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by BIGINT NULL,
    deleted_at TIMESTAMPTZ NULL,
    deleted_by BIGINT NULL,
    CONSTRAINT pk_shift_closings PRIMARY KEY (id),
    CONSTRAINT uq_shift_closings_uuid UNIQUE (uuid),
    CONSTRAINT ck_shift_closings_money CHECK (opening_cash >= 0 AND counted_cash >= 0),
    CONSTRAINT fk_shift_closings_branch FOREIGN KEY (branch_id) REFERENCES organization.branches(id) ON DELETE RESTRICT,
    CONSTRAINT fk_shift_closings_created_by FOREIGN KEY (created_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_shift_closings_updated_by FOREIGN KEY (updated_by) REFERENCES auth.accounts(id) ON DELETE SET NULL,
    CONSTRAINT fk_shift_closings_deleted_by FOREIGN KEY (deleted_by) REFERENCES auth.accounts(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS ix_shift_closings_date ON finance.shift_closings (branch_id, closing_date DESC) WHERE deleted_at IS NULL;

-- Hệ thống tài khoản (dmtk) và định khoản tự động (dmnx) lấy từ dữ liệu gold_chuan (chỉ dữ liệu).
INSERT INTO finance.accounts (code, name, is_ledger, is_debt, is_active)
SELECT v.code, v.name, v.is_ledger, v.is_debt, v.is_active FROM (VALUES
    ('111', 'Tiền bán hàng', NULL, TRUE, FALSE, TRUE),
    ('1111', 'Tiền mặt VNĐ', '111', FALSE, FALSE, TRUE),
    ('11111', 'Tiền mặt Quầy vàng ta', '1111', FALSE, FALSE, TRUE),
    ('11112', 'Tiền mặt Quầy bông tai vàng tây + bạc nam', '1111', FALSE, FALSE, TRUE),
    ('11114', 'Tiền mặt Quầy Dây + Mặt + Nhẫn + Lắc vàng tây', '1111', FALSE, FALSE, TRUE),
    ('11116', 'Tiền mặt Quầy bạc nữ', '1111', FALSE, FALSE, TRUE),
    ('11117', 'Tiền mặt Quầy bạc trẻ em', '1111', FALSE, FALSE, TRUE),
    ('1112', 'Tiền chuyển khoản', '111', FALSE, FALSE, TRUE),
    ('112', 'Tiền ngân hàng', NULL, TRUE, FALSE, TRUE),
    ('121', 'CHO VAY', NULL, FALSE, FALSE, TRUE),
    ('1211', 'Cho vay tiền VND', '121', FALSE, FALSE, TRUE),
    ('12111', 'Cho vay tiền VND ngắn hạn', '1211', FALSE, FALSE, TRUE),
    ('12112', 'Cho vay tiền VND dài hạn', '1211', FALSE, FALSE, TRUE),
    ('1212', 'Đầu tư cổ phần/ trái phiếu', '121', FALSE, FALSE, TRUE),
    ('1213', 'Cho vay ngoại tệ ( USD...)', '121', FALSE, FALSE, TRUE),
    ('1214', 'Cho vay vàng', '121', FALSE, FALSE, TRUE),
    ('1215', 'Đầu tư đât', '121', FALSE, FALSE, TRUE),
    ('1216', 'Tiền gửi ngân hàng', '121', FALSE, FALSE, TRUE),
    ('1219', 'Chuyển vay quá hạn', '121', FALSE, FALSE, TRUE),
    ('131', 'PHẢI THU', NULL, FALSE, FALSE, TRUE),
    ('1311', 'Phải thu vận tải', '131', FALSE, FALSE, TRUE),
    ('1312', 'Phải thu khác của khách hàng', '131', FALSE, FALSE, TRUE),
    ('138', 'Phải thu khác', NULL, FALSE, FALSE, TRUE),
    ('152', 'VẬT TƯ, HÀNG HÓA', NULL, FALSE, FALSE, TRUE),
    ('1521', 'Vàng 9999', '152', FALSE, FALSE, TRUE),
    ('1522', 'Vàng 70%', '152', FALSE, FALSE, TRUE),
    ('1523', 'Ngoại tệ', '152', FALSE, FALSE, TRUE),
    ('156', 'Nhập - Xuất kho', NULL, TRUE, FALSE, TRUE),
    ('311', 'Vay ngắn hạn', NULL, FALSE, FALSE, FALSE),
    ('331', 'Phải trả người bán', NULL, FALSE, FALSE, TRUE),
    ('3311', 'Mua vật tư, hàng hóa', '331', FALSE, FALSE, TRUE),
    ('3312', 'Khác', '331', FALSE, FALSE, TRUE),
    ('333', 'Thuế', NULL, FALSE, FALSE, TRUE),
    ('335', 'Chi phí phải trả', NULL, FALSE, FALSE, FALSE),
    ('3351', 'Chi phí phải trả', '335', FALSE, FALSE, FALSE),
    ('3352', 'Chi phí khách trả', '335', FALSE, FALSE, FALSE),
    ('338', 'Phải trả khác 1', NULL, FALSE, FALSE, FALSE),
    ('3381', 'Nộp tiền đầu ngày', '338', FALSE, FALSE, TRUE),
    ('341', 'HUY ĐỘNG VỐN', NULL, FALSE, FALSE, TRUE),
    ('3411', 'Tiền gửi VNĐ', '341', FALSE, FALSE, TRUE),
    ('34111', 'Tiền gửi VNĐ ngắn hạn', '3411', FALSE, FALSE, TRUE),
    ('34112', 'Tiền gửi VNĐ dài n hạn', '3411', FALSE, FALSE, TRUE),
    ('3412', 'Huy động ngoại tệ( USD)', '341', FALSE, FALSE, TRUE),
    ('3413', 'Huy động vàng 9999 (AU)', '341', FALSE, FALSE, TRUE),
    ('3414', 'Huy động khác', '341', FALSE, FALSE, TRUE),
    ('3418', 'Vay ngân hàng', '341', FALSE, FALSE, TRUE),
    ('34181', 'Vay ngân hàng có kỳ hạn', '3418', FALSE, FALSE, TRUE),
    ('34182', 'Vay ngân hàng không kỳ hạn', '3418', FALSE, FALSE, TRUE),
    ('3419', 'Chuyển vay quá hạn', '341', FALSE, FALSE, TRUE),
    ('342', 'NHẬN VỐN GÓP', NULL, FALSE, FALSE, TRUE),
    ('411', 'Nguồn vốn kinh doanh', NULL, FALSE, FALSE, TRUE),
    ('4111', 'Vốn đầu tư của chủ sở hữu', '411', FALSE, FALSE, TRUE),
    ('421', 'LỢI NHUẬN', NULL, FALSE, FALSE, TRUE),
    ('511', 'Doanh thu bán hàng hóa và cung cấp dịch vụ', NULL, TRUE, FALSE, TRUE),
    ('5111', 'Doanh thu bán hàng hóa', '511', FALSE, FALSE, TRUE),
    ('521', 'Các khoản giảm trừ doanh thu', NULL, TRUE, FALSE, TRUE),
    ('5211', 'Chiết khấu thương mại', '521', FALSE, FALSE, TRUE),
    ('5212', 'Tài khoản chiết khấu thương mại 1', '521', TRUE, FALSE, TRUE),
    ('621', 'Chi phí nguyên liệu, vật liệu trực tiếp', NULL, FALSE, FALSE, FALSE),
    ('642', 'Chi phí quản lý kinh doanh', NULL, TRUE, FALSE, TRUE),
    ('6421', 'Chi phí bán hàng', '642', FALSE, FALSE, TRUE),
    ('6422', 'Chi phí chế tác', '642', FALSE, FALSE, TRUE),
    ('6423', 'Chi phí ( rủi ro+ bù giá)', '642', FALSE, FALSE, TRUE),
    ('6424', 'Chi phí tiền ăn', '642', FALSE, FALSE, TRUE),
    ('6425', 'Chi phí điện, nước, điện thoại', '642', FALSE, FALSE, TRUE),
    ('6426', 'Thuế KD vàng, bạc', '642', FALSE, FALSE, TRUE),
    ('6427', 'Khấu hao TSCĐ', '642', FALSE, FALSE, TRUE),
    ('6429', 'Chi phí khác', '642', FALSE, FALSE, TRUE),
    ('711', 'Thu nhập khác', NULL, TRUE, FALSE, TRUE),
    ('811', 'Chi phí khác', NULL, TRUE, FALSE, TRUE),
    ('912', 'KẾT QUẢ HĐ TÀI CHÍNH', NULL, FALSE, FALSE, TRUE),
    ('9121', 'Thu nhập', '912', FALSE, FALSE, TRUE),
    ('91211', 'Lãi cho vay tiền VND', '9121', FALSE, FALSE, TRUE),
    ('91212', 'Lãi đầu tư cổ phần', '9121', FALSE, FALSE, TRUE),
    ('91213', 'Lãi cho vay ngoại tệ', '9121', FALSE, FALSE, TRUE),
    ('91214', 'Lãi cho vay vàng', '9121', FALSE, FALSE, TRUE),
    ('91215', 'Thu khác HĐ tài chính', '9121', FALSE, FALSE, TRUE),
    ('91218', 'Lãi tiền gửi Ngân hàng', '9121', FALSE, FALSE, TRUE),
    ('9122', 'Chi phí', '912', FALSE, FALSE, TRUE),
    ('91221', 'Trả lãi tiền gửi VND', '9122', FALSE, FALSE, TRUE),
    ('91222', 'Trả lãi huy động ngoại tệ', '9122', FALSE, FALSE, TRUE),
    ('91223', 'Trả lãi huy động AU 9999', '9122', FALSE, FALSE, TRUE),
    ('91224', 'Trả lãi huy động TC khác', '9122', FALSE, FALSE, TRUE),
    ('91228', 'Trả lãi tiền vay Ngân hàng', '9122', FALSE, FALSE, TRUE),
    ('9123', 'Kết chuyển lợi nhuận HĐTC', '912', FALSE, FALSE, TRUE),
    ('913', 'THU CÔNG HÀNG HÓA (AU+ AG)', NULL, FALSE, FALSE, TRUE),
    ('TK5', 'Phải thu của khách hàng 1', NULL, FALSE, FALSE, TRUE),
    ('TKKHAC', 'Tài khoản khác', NULL, FALSE, FALSE, FALSE)
) AS v(code, name, parent_code, is_ledger, is_debt, is_active)
WHERE NOT EXISTS (SELECT 1 FROM finance.accounts a WHERE lower(a.code) = lower(v.code) AND a.deleted_at IS NULL);

UPDATE finance.accounts a SET parent_id = p.id FROM (VALUES
    ('111', 'Tiền bán hàng', NULL, TRUE, FALSE, TRUE),
    ('1111', 'Tiền mặt VNĐ', '111', FALSE, FALSE, TRUE),
    ('11111', 'Tiền mặt Quầy vàng ta', '1111', FALSE, FALSE, TRUE),
    ('11112', 'Tiền mặt Quầy bông tai vàng tây + bạc nam', '1111', FALSE, FALSE, TRUE),
    ('11114', 'Tiền mặt Quầy Dây + Mặt + Nhẫn + Lắc vàng tây', '1111', FALSE, FALSE, TRUE),
    ('11116', 'Tiền mặt Quầy bạc nữ', '1111', FALSE, FALSE, TRUE),
    ('11117', 'Tiền mặt Quầy bạc trẻ em', '1111', FALSE, FALSE, TRUE),
    ('1112', 'Tiền chuyển khoản', '111', FALSE, FALSE, TRUE),
    ('112', 'Tiền ngân hàng', NULL, TRUE, FALSE, TRUE),
    ('121', 'CHO VAY', NULL, FALSE, FALSE, TRUE),
    ('1211', 'Cho vay tiền VND', '121', FALSE, FALSE, TRUE),
    ('12111', 'Cho vay tiền VND ngắn hạn', '1211', FALSE, FALSE, TRUE),
    ('12112', 'Cho vay tiền VND dài hạn', '1211', FALSE, FALSE, TRUE),
    ('1212', 'Đầu tư cổ phần/ trái phiếu', '121', FALSE, FALSE, TRUE),
    ('1213', 'Cho vay ngoại tệ ( USD...)', '121', FALSE, FALSE, TRUE),
    ('1214', 'Cho vay vàng', '121', FALSE, FALSE, TRUE),
    ('1215', 'Đầu tư đât', '121', FALSE, FALSE, TRUE),
    ('1216', 'Tiền gửi ngân hàng', '121', FALSE, FALSE, TRUE),
    ('1219', 'Chuyển vay quá hạn', '121', FALSE, FALSE, TRUE),
    ('131', 'PHẢI THU', NULL, FALSE, FALSE, TRUE),
    ('1311', 'Phải thu vận tải', '131', FALSE, FALSE, TRUE),
    ('1312', 'Phải thu khác của khách hàng', '131', FALSE, FALSE, TRUE),
    ('138', 'Phải thu khác', NULL, FALSE, FALSE, TRUE),
    ('152', 'VẬT TƯ, HÀNG HÓA', NULL, FALSE, FALSE, TRUE),
    ('1521', 'Vàng 9999', '152', FALSE, FALSE, TRUE),
    ('1522', 'Vàng 70%', '152', FALSE, FALSE, TRUE),
    ('1523', 'Ngoại tệ', '152', FALSE, FALSE, TRUE),
    ('156', 'Nhập - Xuất kho', NULL, TRUE, FALSE, TRUE),
    ('311', 'Vay ngắn hạn', NULL, FALSE, FALSE, FALSE),
    ('331', 'Phải trả người bán', NULL, FALSE, FALSE, TRUE),
    ('3311', 'Mua vật tư, hàng hóa', '331', FALSE, FALSE, TRUE),
    ('3312', 'Khác', '331', FALSE, FALSE, TRUE),
    ('333', 'Thuế', NULL, FALSE, FALSE, TRUE),
    ('335', 'Chi phí phải trả', NULL, FALSE, FALSE, FALSE),
    ('3351', 'Chi phí phải trả', '335', FALSE, FALSE, FALSE),
    ('3352', 'Chi phí khách trả', '335', FALSE, FALSE, FALSE),
    ('338', 'Phải trả khác 1', NULL, FALSE, FALSE, FALSE),
    ('3381', 'Nộp tiền đầu ngày', '338', FALSE, FALSE, TRUE),
    ('341', 'HUY ĐỘNG VỐN', NULL, FALSE, FALSE, TRUE),
    ('3411', 'Tiền gửi VNĐ', '341', FALSE, FALSE, TRUE),
    ('34111', 'Tiền gửi VNĐ ngắn hạn', '3411', FALSE, FALSE, TRUE),
    ('34112', 'Tiền gửi VNĐ dài n hạn', '3411', FALSE, FALSE, TRUE),
    ('3412', 'Huy động ngoại tệ( USD)', '341', FALSE, FALSE, TRUE),
    ('3413', 'Huy động vàng 9999 (AU)', '341', FALSE, FALSE, TRUE),
    ('3414', 'Huy động khác', '341', FALSE, FALSE, TRUE),
    ('3418', 'Vay ngân hàng', '341', FALSE, FALSE, TRUE),
    ('34181', 'Vay ngân hàng có kỳ hạn', '3418', FALSE, FALSE, TRUE),
    ('34182', 'Vay ngân hàng không kỳ hạn', '3418', FALSE, FALSE, TRUE),
    ('3419', 'Chuyển vay quá hạn', '341', FALSE, FALSE, TRUE),
    ('342', 'NHẬN VỐN GÓP', NULL, FALSE, FALSE, TRUE),
    ('411', 'Nguồn vốn kinh doanh', NULL, FALSE, FALSE, TRUE),
    ('4111', 'Vốn đầu tư của chủ sở hữu', '411', FALSE, FALSE, TRUE),
    ('421', 'LỢI NHUẬN', NULL, FALSE, FALSE, TRUE),
    ('511', 'Doanh thu bán hàng hóa và cung cấp dịch vụ', NULL, TRUE, FALSE, TRUE),
    ('5111', 'Doanh thu bán hàng hóa', '511', FALSE, FALSE, TRUE),
    ('521', 'Các khoản giảm trừ doanh thu', NULL, TRUE, FALSE, TRUE),
    ('5211', 'Chiết khấu thương mại', '521', FALSE, FALSE, TRUE),
    ('5212', 'Tài khoản chiết khấu thương mại 1', '521', TRUE, FALSE, TRUE),
    ('621', 'Chi phí nguyên liệu, vật liệu trực tiếp', NULL, FALSE, FALSE, FALSE),
    ('642', 'Chi phí quản lý kinh doanh', NULL, TRUE, FALSE, TRUE),
    ('6421', 'Chi phí bán hàng', '642', FALSE, FALSE, TRUE),
    ('6422', 'Chi phí chế tác', '642', FALSE, FALSE, TRUE),
    ('6423', 'Chi phí ( rủi ro+ bù giá)', '642', FALSE, FALSE, TRUE),
    ('6424', 'Chi phí tiền ăn', '642', FALSE, FALSE, TRUE),
    ('6425', 'Chi phí điện, nước, điện thoại', '642', FALSE, FALSE, TRUE),
    ('6426', 'Thuế KD vàng, bạc', '642', FALSE, FALSE, TRUE),
    ('6427', 'Khấu hao TSCĐ', '642', FALSE, FALSE, TRUE),
    ('6429', 'Chi phí khác', '642', FALSE, FALSE, TRUE),
    ('711', 'Thu nhập khác', NULL, TRUE, FALSE, TRUE),
    ('811', 'Chi phí khác', NULL, TRUE, FALSE, TRUE),
    ('912', 'KẾT QUẢ HĐ TÀI CHÍNH', NULL, FALSE, FALSE, TRUE),
    ('9121', 'Thu nhập', '912', FALSE, FALSE, TRUE),
    ('91211', 'Lãi cho vay tiền VND', '9121', FALSE, FALSE, TRUE),
    ('91212', 'Lãi đầu tư cổ phần', '9121', FALSE, FALSE, TRUE),
    ('91213', 'Lãi cho vay ngoại tệ', '9121', FALSE, FALSE, TRUE),
    ('91214', 'Lãi cho vay vàng', '9121', FALSE, FALSE, TRUE),
    ('91215', 'Thu khác HĐ tài chính', '9121', FALSE, FALSE, TRUE),
    ('91218', 'Lãi tiền gửi Ngân hàng', '9121', FALSE, FALSE, TRUE),
    ('9122', 'Chi phí', '912', FALSE, FALSE, TRUE),
    ('91221', 'Trả lãi tiền gửi VND', '9122', FALSE, FALSE, TRUE),
    ('91222', 'Trả lãi huy động ngoại tệ', '9122', FALSE, FALSE, TRUE),
    ('91223', 'Trả lãi huy động AU 9999', '9122', FALSE, FALSE, TRUE),
    ('91224', 'Trả lãi huy động TC khác', '9122', FALSE, FALSE, TRUE),
    ('91228', 'Trả lãi tiền vay Ngân hàng', '9122', FALSE, FALSE, TRUE),
    ('9123', 'Kết chuyển lợi nhuận HĐTC', '912', FALSE, FALSE, TRUE),
    ('913', 'THU CÔNG HÀNG HÓA (AU+ AG)', NULL, FALSE, FALSE, TRUE),
    ('TK5', 'Phải thu của khách hàng 1', NULL, FALSE, FALSE, TRUE),
    ('TKKHAC', 'Tài khoản khác', NULL, FALSE, FALSE, FALSE)
) AS v(code, name, parent_code, is_ledger, is_debt, is_active)
JOIN finance.accounts p ON p.code = v.parent_code
WHERE a.code = v.code AND v.parent_code IS NOT NULL;

INSERT INTO finance.posting_rules (code, name, account_id, use_sell, use_buy, is_active)
SELECT v.code, v.name, a.id, v.use_sell, v.use_buy, v.is_active FROM (VALUES
    ('11111', 'Tiền mặt quầy vàng ta', '11111', FALSE, FALSE, TRUE),
    ('11112', 'Tiền mặt quầy bông tai vàng tây + bạc nam', '11112', FALSE, FALSE, TRUE),
    ('11114', 'Tiền mặt quầy Dây + Mặt + Nhẫn + Lắc vàng tây', '11114', FALSE, FALSE, TRUE),
    ('11116', 'Tiền mặt quầy bạc nữ', '11116', FALSE, FALSE, TRUE),
    ('11117', 'Tiền mặt quầy bạc trẻ em', '11117', FALSE, FALSE, TRUE),
    ('BTM', 'Bán tiền mặt', '1111', TRUE, FALSE, TRUE),
    ('BTM3', 'Bán tiền mặt Q3', '11113', TRUE, FALSE, TRUE),
    ('BTS', 'Bán trả sau', '131', TRUE, FALSE, TRUE),
    ('CHVQH', 'Chuyển vay quá hạn', '3419', FALSE, FALSE, TRUE),
    ('CK', 'Chuyển khoản', '1112', FALSE, FALSE, TRUE),
    ('CKHAC', 'Chi khác', '338', FALSE, FALSE, TRUE),
    ('CVQH', 'Chuyển vay quá hạn', '1219', FALSE, FALSE, TRUE),
    ('CVTVND', 'Cho vay tiền VNĐ', '1211', FALSE, FALSE, TRUE),
    ('CVUSD', 'Cho vay ngoại tệ (USD,...)', '1213', FALSE, FALSE, TRUE),
    ('CVV', 'Cho vay vàng', '1214', FALSE, FALSE, TRUE),
    ('DTCPTP', 'Đầu tư cổ phần\trái phiếu', '1212', FALSE, FALSE, TRUE),
    ('DTDAT', 'Đầu tư đất đai', '1215', FALSE, FALSE, TRUE),
    ('GNHCKH', 'Tiền gửi ngân hàng có kỳ hạn', '1122', FALSE, FALSE, TRUE),
    ('GNHKKH', 'Tiền gửi ngân hàng không kỳ hạn', '1121', FALSE, FALSE, TRUE),
    ('GTVND', 'Tiền gửi VNĐ', '3411', FALSE, FALSE, TRUE),
    ('GVNDCKH', 'Tiền gửi VNĐ có kỳ hạn', '34111', FALSE, FALSE, TRUE),
    ('GVNDKKH', 'Tiền gửi VNĐ không kỳ hạn', '34112', FALSE, FALSE, TRUE),
    ('HDKHAC', 'Huy động khác', '3414', FALSE, FALSE, TRUE),
    ('HDNTUSD', 'Huy động ngoại tệ (USD)', '3412', FALSE, FALSE, TRUE),
    ('HDVANG', 'Huy động vàng 9999(AU)', '3413', FALSE, FALSE, TRUE),
    ('LGNH', 'Lãi tiền gửi ngân hàng', '91218', FALSE, FALSE, TRUE),
    ('MTM', 'Mua tiền mặt', '1111', FALSE, TRUE, TRUE),
    ('MTS', 'Mua trả sau', '331', FALSE, TRUE, TRUE),
    ('NOP_DAU_NGAY', 'Nộp tiền đầu ngày', '3381', FALSE, FALSE, TRUE),
    ('NX5', 'Xuất - NHập kho', '338', FALSE, FALSE, TRUE),
    ('NXK', 'Xuất - NHập kho', '156', FALSE, FALSE, TRUE),
    ('TCKH', 'Bán trả sau', '138', FALSE, FALSE, TRUE),
    ('TCQ1', 'Thu chi quỹ 1', '1111', FALSE, FALSE, TRUE),
    ('TCQ3', 'Thu chi qũy 3', '11113', FALSE, FALSE, TRUE),
    ('TKHAC', 'Thu khác', '138', FALSE, FALSE, TRUE),
    ('TLCVTVND', 'Lãi cho vay tiền VNĐ', '91211', FALSE, FALSE, TRUE),
    ('TLCVV', 'Lãi cho vay vàng', '91214', FALSE, FALSE, TRUE),
    ('TLDTCP', 'Lãi đầu tư cổ phần', '91212', FALSE, FALSE, TRUE),
    ('TLGTVND', 'Trả lãi tiền gửi VNĐ', '91221', FALSE, FALSE, TRUE),
    ('TLHDKHAC', 'Trả lãi huy động TC khác', '91224', FALSE, FALSE, TRUE),
    ('TLHDUSD', 'Trả lãi huy động ngoại tệ', '91222', FALSE, FALSE, TRUE),
    ('TLHDVANG', 'Trả lãi huy động ngoại tệ', '91223', FALSE, FALSE, TRUE),
    ('TLVNGHANG', 'Trả lãi tiền vay ngân hàng', '91228', FALSE, FALSE, TRUE),
    ('TLVUSD', 'Lãi cho vay ngoại tệ', '91213', FALSE, FALSE, TRUE),
    ('VNDCKH', 'Cho vay tiền VNĐ ngắn hạn', '12111', FALSE, FALSE, TRUE),
    ('VNDKKH', 'Cho vay tiền VNĐ dài hạn', '12112', FALSE, FALSE, TRUE),
    ('VNGHANG', 'Vay ngân hàng', '3418', FALSE, FALSE, TRUE),
    ('VNHDH', 'Vay ngân hàng dài hạn', '34182', FALSE, FALSE, TRUE),
    ('VNHNH', 'Vay ngân hàng ngắn hạn', '34181', FALSE, FALSE, TRUE),
    ('XDC', 'Xuất kho', '338', FALSE, FALSE, TRUE)
) AS v(code, name, account_code, use_sell, use_buy, is_active)
LEFT JOIN finance.accounts a ON a.code = v.account_code AND a.deleted_at IS NULL
WHERE NOT EXISTS (SELECT 1 FROM finance.posting_rules r WHERE lower(r.code) = lower(v.code) AND r.deleted_at IS NULL);

-- Hình thức thanh toán mặc định: tiền mặt và chuyển khoản (thêm tài khoản ngân hàng ở Quản trị › Hình thức thanh toán).
INSERT INTO finance.payment_methods (code, name, kind, posting_rule_id, sort_order)
SELECT v.code, v.name, v.kind, r.id, v.sort_order FROM (VALUES ('TM', 'Tiền mặt', 'CASH', 'BTM', 1), ('CK', 'Chuyển khoản', 'BANK', 'CK', 2))
    AS v(code, name, kind, rule_code, sort_order)
LEFT JOIN finance.posting_rules r ON r.code = v.rule_code AND r.deleted_at IS NULL
WHERE NOT EXISTS (SELECT 1 FROM finance.payment_methods m WHERE lower(m.code) = lower(v.code) AND m.deleted_at IS NULL);

-- Hóa đơn mua bán: hình thức bán / mua là định khoản tự động (mặc định BTS / MTS); chuyển khoản vào hình thức thanh toán.
-- (sales.invoices chưa có dữ liệu thật khi đổi.)
ALTER TABLE sales.invoices
    DROP COLUMN IF EXISTS sale_method,
    DROP COLUMN IF EXISTS buy_method,
    DROP COLUMN IF EXISTS bank,
    ADD COLUMN IF NOT EXISTS sale_rule_id BIGINT NULL,
    ADD COLUMN IF NOT EXISTS buy_rule_id BIGINT NULL,
    ADD COLUMN IF NOT EXISTS transfer_method_id BIGINT NULL,
    ADD CONSTRAINT fk_invoices_sale_rule FOREIGN KEY (sale_rule_id) REFERENCES finance.posting_rules(id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_invoices_buy_rule FOREIGN KEY (buy_rule_id) REFERENCES finance.posting_rules(id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_invoices_transfer_method FOREIGN KEY (transfer_method_id) REFERENCES finance.payment_methods(id) ON DELETE RESTRICT;
