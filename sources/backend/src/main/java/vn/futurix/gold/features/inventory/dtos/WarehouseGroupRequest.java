package vn.futurix.gold.features.inventory.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Tạo / sửa nhóm kho (dùng chung cho mọi chi nhánh). Mã không đổi được sau khi lưu (sửa phải gửi lại đúng mã cũ). */
public record WarehouseGroupRequest(
        @NotBlank(message = "Vui lòng nhập mã nhóm")
        @Size(max = 50, message = "Mã nhóm tối đa 50 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]+$", message = "Mã chỉ gồm chữ không dấu, số và các ký tự _ . -")
        String code,

        @NotBlank(message = "Vui lòng nhập tên nhóm")
        @Size(max = 255, message = "Tên nhóm tối đa 255 ký tự")
        String name,

        @Size(max = 500, message = "Mô tả tối đa 500 ký tự")
        String description
) {
}
