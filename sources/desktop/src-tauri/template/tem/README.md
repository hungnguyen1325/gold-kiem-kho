# Mẫu tem in

Đặt các file mẫu BarTender (`.btw`) trong thư mục này.

- Khi bấm **In tem**, ứng dụng tự chọn mẫu **đã in nhiều lần nhất** (lưu trong
  `print-usage.json` ở thư mục dữ liệu ứng dụng). Chưa in lần nào thì dùng mẫu đầu
  tiên theo tên.
- Dữ liệu tem được ghi ra `data.csv` ngay trong thư mục này rồi truyền cho
  BarTender bằng `/D=data.csv`.
- Nếu thư mục này không ghi được (ví dụ bản cài trong `Program Files`), CSV được
  ghi vào thư mục dữ liệu ứng dụng (`labels/<số phiếu>.csv`) và vẫn in bình thường.
- Các cột CSV phải khớp với trường của mẫu `.btw`:
  `MA_SP,QR_LINK,TEN_SP,NCC,DCNCC,DIA_CHI_NCC,TCCS_NCC,MA_NCC,TUOI_VANG,KY_HIEU,TL_TONG,TL_DA,TL_VANG,TL_TONG_GAM,TL_DA_GAM,TL_VANG_GAM,TIEN_CONG,TIEN_DA,TONG_CONG_DA,GIA_BAN,NGAY_IN`.
  Mẫu mặc định `tem.btw` được lấy từ ứng dụng intem_sad và dùng đúng bộ cột này.
