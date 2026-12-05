package vn.futurix.gold.features.catalog.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/** Tạo / sửa đơn vị tính. Mã không đổi được sau khi lưu (sửa phải gửi lại đúng mã cũ). */
public record UnitRequest(
        @NotBlank(message = "Vui lòng nhập mã đơn vị")
        @Size(max = 50, message = "Mã đơn vị tối đa 50 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]+$", message = "Mã chỉ gồm chữ không dấu, số và các ký tự _ . -")
        String code,

        @NotBlank(message = "Vui lòng nhập tên đơn vị")
        @Size(max = 100, message = "Tên đơn vị tối đa 100 ký tự")
        String name,

        /** Bỏ trống: thêm mới thì xếp cuối, sửa thì giữ nguyên. */
        @PositiveOrZero(message = "Thứ tự không được âm")
        Integer sortOrder,

        /** Bỏ trống: thêm mới thì đang dùng, sửa thì giữ nguyên. */
        Boolean active
) {
}
