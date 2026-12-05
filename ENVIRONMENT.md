# Cấu hình môi trường

Sao chép `sources/backend/.env.example` thành `sources/backend/.env`, rồi điền cấu hình PostgreSQL và khóa JWT riêng. Chạy backend từ thư mục `sources/backend` để Spring đọc đúng `.env`. Biến môi trường của tiến trình được ưu tiên hơn tệp này.

Không dùng nguyên các giá trị placeholder. `JWT_SECRET` cần được sinh ngẫu nhiên, tối thiểu 32 byte. Không đưa mật khẩu, token, khóa ký hoặc dữ liệu xuất từ database vào Git.

Frontend không được chứa bí mật: mọi giá trị đóng gói vào ứng dụng, kể cả biến `VITE_*`, đều có thể được người dùng đọc. Cấu hình API mặc định dùng `http://localhost:8080/api`.

`.gitignore` loại tệp `.env`, khóa riêng, dependency, kết quả build, log và bản sao lưu. Các tệp cấu hình mẫu, migration SQL và lockfile vẫn được quản lý trong Git.

Nếu bí mật đã từng được commit, xóa tệp khỏi phiên bản mới không xóa nó khỏi lịch sử. Cần thay mật khẩu/thu hồi khóa cũ; xử lý lịch sử Git phải được phối hợp với những người đang dùng repository.
