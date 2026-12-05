package vn.futurix.gold.features.inventory.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** Dữ liệu tạo / sửa kho. Chi nhánh và mã không đổi được sau khi lưu (sửa phải gửi lại đúng giá trị cũ). */
public record WarehouseRequest(
        /** uuid chi nhánh sở hữu kho. */
        @NotNull(message = "Vui lòng chọn chi nhánh")
        UUID branchId,

        /** uuid nhóm kho (dùng chung); bỏ trống = chưa phân nhóm. */
        UUID groupId,

        @NotBlank(message = "Vui lòng nhập mã kho")
        @Size(max = 50, message = "Mã kho tối đa 50 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]+$", message = "Mã chỉ gồm chữ không dấu, số và các ký tự _ . -")
        String code,

        @NotBlank(message = "Vui lòng nhập tên kho")
        @Size(max = 255, message = "Tên kho tối đa 255 ký tự")
        String name,

        @Size(max = 500, message = "Địa chỉ tối đa 500 ký tự")
        String address,

        @Size(max = 500, message = "Mô tả tối đa 500 ký tự")
        String description,

        /** Bỏ trống: tạo mới thì đang hoạt động, sửa thì giữ nguyên. */
        Boolean active
) {
}
