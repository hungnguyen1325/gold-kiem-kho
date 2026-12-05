package vn.futurix.gold.features.finance.dtos;

import jakarta.validation.constraints.*;
import vn.futurix.gold.features.finance.enums.VoucherKind;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** Lập / sửa phiếu thu chi. Loại phiếu và chi nhánh không đổi sau khi lưu. */
public record CashVoucherRequest(
        @NotNull(message = "Vui lòng chọn chi nhánh")
        UUID branchId,
        java.time.LocalTime transactionTime,
        UUID employeeId,
        @NotNull(message = "Vui lòng chọn phiếu thu hay phiếu chi")
        VoucherKind kind,
        @PastOrPresent(message = "Ngày phiếu không được sau hôm nay")
        LocalDate voucherDate,
        @NotNull(message = "Vui lòng chọn hình thức thanh toán")
        UUID paymentMethodId,
        /** Định khoản đối ứng (thu khác, chi khác…). */
        UUID postingRuleId,
        @NotNull(message = "Vui lòng nhập số tiền")
        @Positive(message = "Số tiền phải lớn hơn 0")
        @Digits(integer = 18, fraction = 6, message = "Số tiền không hợp lệ")
        BigDecimal amount,
        @Size(max = 255, message = "Người nộp / nhận tối đa 255 ký tự")
        String partnerName,
        @NotBlank(message = "Vui lòng nhập lý do")
        @Size(max = 500, message = "Lý do tối đa 500 ký tự")
        String reason,
        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note
) {
}
