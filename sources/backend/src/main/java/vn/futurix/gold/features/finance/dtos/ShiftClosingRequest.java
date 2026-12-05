package vn.futurix.gold.features.finance.dtos;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** Chốt ca: số liệu hóa đơn / thu chi do server tính lại lúc lưu. */
public record ShiftClosingRequest(
        @NotNull(message = "Vui lòng chọn chi nhánh")
        UUID branchId,
        UUID employeeId,
        @NotNull(message = "Vui lòng chọn ngày chốt ca")
        @PastOrPresent(message = "Ngày chốt ca không được sau hôm nay")
        LocalDate closingDate,
        @PositiveOrZero(message = "Tiền đầu ca không được âm") @Digits(integer = 18, fraction = 6, message = "Tiền đầu ca không hợp lệ")
        BigDecimal openingCash,
        @NotNull(message = "Vui lòng nhập tiền mặt đếm được")
        @PositiveOrZero(message = "Tiền mặt đếm được không được âm") @Digits(integer = 18, fraction = 6, message = "Tiền mặt không hợp lệ")
        BigDecimal countedCash,
        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note
) {
}
