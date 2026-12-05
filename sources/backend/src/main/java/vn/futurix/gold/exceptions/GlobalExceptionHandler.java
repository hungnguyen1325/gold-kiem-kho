package vn.futurix.gold.exceptions;

import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import vn.futurix.gold.common.response.Failure;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;

/** Chuyển mọi lỗi thành Failure (cả lỗi 401/403 từ filter, qua SecurityExceptionHandler). */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final URI BLANK = URI.create("about:blank");

    // ----- Đăng nhập / token -----

    /** Sai tên đăng nhập hoặc mật khẩu: một thông báo chung, không lộ phần nào sai. */
    @ExceptionHandler(BadCredentialsException.class)
    ResponseEntity<Failure> badCredentials(HttpServletRequest request) {
        return failure(HttpStatus.UNAUTHORIZED, "Tên đăng nhập hoặc mật khẩu không đúng", request);
    }

    @ExceptionHandler(LockedException.class)
    ResponseEntity<Failure> locked(HttpServletRequest request) {
        return failure(HttpStatus.FORBIDDEN, "Tài khoản đã bị khóa", request);
    }

    @ExceptionHandler(DisabledException.class)
    ResponseEntity<Failure> disabled(HttpServletRequest request) {
        return failure(HttpStatus.FORBIDDEN, "Tài khoản đã bị vô hiệu hóa", request);
    }

    @ExceptionHandler(InvalidBearerTokenException.class)
    ResponseEntity<Failure> invalidToken(HttpServletRequest request) {
        return failure(HttpStatus.UNAUTHORIZED, "Phiên đăng nhập không hợp lệ hoặc đã hết hạn", request);
    }

    @ExceptionHandler(AuthenticationException.class)
    ResponseEntity<Failure> unauthenticated(HttpServletRequest request) {
        return failure(HttpStatus.UNAUTHORIZED, "Bạn chưa đăng nhập", request);
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<Failure> accessDenied(HttpServletRequest request) {
        return failure(HttpStatus.FORBIDDEN, "Bạn không có quyền thực hiện thao tác này", request);
    }

    // ----- Dữ liệu gửi lên -----

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<Failure> invalid(MethodArgumentNotValidException ex, HttpServletRequest request) {
        Map<String, String> errors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors()
                .forEach(e -> errors.putIfAbsent(e.getField(), e.getDefaultMessage()));
        return failure(HttpStatus.BAD_REQUEST, "Dữ liệu không hợp lệ", request, errors);
    }

    /** Tham số đường dẫn / query sai kiểu, ví dụ id không phải uuid. */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<Failure> typeMismatch(MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        return failure(HttpStatus.BAD_REQUEST, "Giá trị của tham số '" + ex.getName() + "' không hợp lệ", request);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Failure> unreadable(HttpServletRequest request) {
        return failure(HttpStatus.BAD_REQUEST, "Nội dung yêu cầu không đọc được", request);
    }

    // ----- Nghiệp vụ -----

    @ExceptionHandler(ApiException.class)
    ResponseEntity<Failure> api(ApiException ex, HttpServletRequest request) {
        return failure(ex.getStatus(), ex.getMessage(), request);
    }

    /** Ràng buộc DB (unique, khóa ngoại…) bị vi phạm mà service chưa kiểm trước, ví dụ hai request cùng lúc. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<Failure> integrity(DataIntegrityViolationException ex, HttpServletRequest request) {
        log.warn("Vi phạm ràng buộc dữ liệu tại {}: {}", request.getRequestURI(), ex.getMostSpecificCause().getMessage());
        return failure(HttpStatus.CONFLICT, "Dữ liệu bị trùng hoặc đang được sử dụng", request);
    }

    // ----- Còn lại -----

    @ExceptionHandler(Exception.class)
    ResponseEntity<Failure> other(Exception ex, HttpServletRequest request) {
        // Lỗi của Spring MVC (404, 405, 415…) đã mang sẵn mã HTTP.
        if (ex instanceof ErrorResponse er) {
            HttpStatusCode status = er.getStatusCode();
            String detail = er.getBody().getDetail();
            return failure(status, detail, request, null);
        }
        log.error("Lỗi không xử lý được tại {}", request.getRequestURI(), ex);
        return failure(HttpStatus.INTERNAL_SERVER_ERROR, "Có lỗi xảy ra, vui lòng thử lại sau", request);
    }

    private static ResponseEntity<Failure> failure(HttpStatus status, String detail, HttpServletRequest request) {
        return failure(status, detail, request, null);
    }

    private static ResponseEntity<Failure> failure(HttpStatusCode status, String detail, HttpServletRequest request,
                                                   Map<String, String> errors) {
        String title = status instanceof HttpStatus hs ? hs.getReasonPhrase() : String.valueOf(status.value());
        Failure body = Failure.of(BLANK, title, status.value(), detail, URI.create(request.getRequestURI()), errors);
        return ResponseEntity.status(status).body(body);
    }
}
