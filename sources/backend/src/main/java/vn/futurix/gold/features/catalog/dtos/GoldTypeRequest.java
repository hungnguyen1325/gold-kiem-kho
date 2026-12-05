package vn.futurix.gold.features.catalog.dtos;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/** Tạo / sửa tuổi vàng. Mã không đổi được sau khi lưu (sửa phải gửi lại đúng mã cũ). */
public record GoldTypeRequest(
        @NotBlank(message = "Vui lòng nhập mã tuổi vàng")
        @Size(max = 50, message = "Mã tuổi vàng tối đa 50 ký tự")
        String code,

        @NotBlank(message = "Vui lòng nhập tên tuổi vàng")
        @Size(max = 255, message = "Tên tuổi vàng tối đa 255 ký tự")
        String name,

        /** Hàm lượng ‰: 999.90, 750.00… */
        @NotNull(message = "Vui lòng nhập hàm lượng")
        @DecimalMin(value = "0.01", message = "Hàm lượng phải lớn hơn 0")
        @DecimalMax(value = "1000", message = "Hàm lượng tối đa 1000‰")
        @Digits(integer = 4, fraction = 2, message = "Hàm lượng tối đa 2 chữ số thập phân")
        BigDecimal purity,

        /** Bỏ trống: thêm mới thì xếp cuối, sửa thì giữ nguyên. */
        @PositiveOrZero(message = "Thứ tự không được âm")
        Integer sortOrder,

        /** Bỏ trống: thêm mới thì đang dùng, sửa thì giữ nguyên. */
        Boolean active
) {
}
