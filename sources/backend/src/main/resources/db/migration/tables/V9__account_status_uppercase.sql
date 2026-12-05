-- =====================================================================
-- V9 auth: giá trị enum auth.account_status viết HOA, trùng tên hằng enum Java
-- (features/auth/enums/AccountStatus) để Hibernate ánh xạ thẳng, không cần converter.
-- RENAME VALUE giữ nguyên dữ liệu đang có và DEFAULT của cột (tự thành 'ACTIVE').
-- =====================================================================

ALTER TYPE auth.account_status RENAME VALUE 'active' TO 'ACTIVE';
ALTER TYPE auth.account_status RENAME VALUE 'locked' TO 'LOCKED';
ALTER TYPE auth.account_status RENAME VALUE 'disabled' TO 'DISABLED';
