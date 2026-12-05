package vn.futurix.gold.features.finance.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import vn.futurix.gold.features.finance.enums.PaymentKind;

import java.util.UUID;

/** Thêm / sửa hình thức thanh toán (tiền mặt / tài khoản ngân hàng). Mã không đổi sau khi lưu. */
public record PaymentMethodRequest(
        @NotBlank(message = "Vui lòng nhập mã hình thức")
        @Size(max = 20, message = "Mã tối đa 20 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]+$", message = "Mã chỉ gồm chữ không dấu, số và _ . -")
        String code,
        @NotBlank(message = "Vui lòng nhập tên hình thức")
        @Size(max = 100, message = "Tên tối đa 100 ký tự")
        String name,
        @NotNull(message = "Vui lòng chọn loại: tiền mặt hay ngân hàng")
        PaymentKind kind,
        @Size(max = 100, message = "Tên ngân hàng tối đa 100 ký tự")
        String bankName,
        @Pattern(regexp = "^[0-9]{6}$", message = "Mã ngân hàng (BIN) gồm 6 chữ số")
        String bankBin,
        @Size(max = 50, message = "Số tài khoản tối đa 50 ký tự")
        String accountNumber,
        @Size(max = 255, message = "Chủ tài khoản tối đa 255 ký tự")
        String accountHolder,
        UUID postingRuleId,
        @PositiveOrZero(message = "Thứ tự không được âm")
        Integer sortOrder,
        Boolean active,
        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note
) {
}
