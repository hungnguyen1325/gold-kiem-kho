-- Mã ngân hàng theo chuẩn VietQR / NAPAS 247 (BIN 6 số) cho tài khoản chuyển khoản:
-- cần để tạo mã QR chuyển khoản (số tài khoản + số tiền + nội dung) mà mọi app ngân hàng quét được.
ALTER TABLE finance.payment_methods ADD COLUMN bank_bin VARCHAR(6) NULL;

-- Điền sẵn cho các ngân hàng trước đây chọn từ danh sách gợi ý (khớp tên, không phân biệt hoa thường).
UPDATE finance.payment_methods pm
SET bank_bin = b.bin
FROM (VALUES
    ('techcombank', '970407'),
    ('vietcombank', '970436'),
    ('mb', '970422'),
    ('mbbank', '970422'),
    ('mb bank', '970422'),
    ('bidv', '970418'),
    ('vietinbank', '970415'),
    ('agribank', '970405'),
    ('acb', '970416'),
    ('vpbank', '970432'),
    ('tpbank', '970423'),
    ('sacombank', '970403')
) AS b(name, bin)
WHERE pm.kind = 'BANK' AND pm.bank_bin IS NULL AND lower(trim(pm.bank_name)) = b.name;
