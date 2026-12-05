package vn.futurix.gold.exceptions;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/** Lỗi nghiệp vụ trả thẳng cho client: mã HTTP + thông báo (detail của Failure). */
@Getter
public class ApiException extends RuntimeException {

    private final HttpStatus status;

    public ApiException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public static ApiException notFound(String message) {
        return new ApiException(HttpStatus.NOT_FOUND, message);
    }

    /** Trùng dữ liệu (mã đã tồn tại…). */
    public static ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT, message);
    }

    /** Vi phạm quy tắc nghiệp vụ (không xóa được chi nhánh chính…). */
    public static ApiException unprocessable(String message) {
        return new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, message);
    }
}
