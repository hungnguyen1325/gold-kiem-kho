package vn.futurix.gold.features.organization.dtos;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** Dữ liệu tạo / sửa chi nhánh. Chi nhánh chính đổi qua API riêng (PATCH /branches/{id}/main). */
public record BranchRequest(
        /** uuid nhóm chi nhánh; bỏ trống = chưa phân nhóm. */
        UUID groupId,

        @NotBlank(message = "Vui lòng nhập mã chi nhánh")
        @Size(max = 50, message = "Mã chi nhánh tối đa 50 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]+$", message = "Mã chỉ gồm chữ không dấu, số và các ký tự _ . -")
        String code,

        @NotBlank(message = "Vui lòng nhập tên chi nhánh")
        @Size(max = 255, message = "Tên chi nhánh tối đa 255 ký tự")
        String name,

        @Size(max = 20, message = "Số điện thoại tối đa 20 ký tự")
        @Pattern(regexp = "^[0-9+ .()-]*$", message = "Số điện thoại không hợp lệ")
        String phone,

        @Size(max = 255, message = "Email tối đa 255 ký tự")
        @Email(message = "Email không hợp lệ")
        String email,

        @Size(max = 500, message = "Địa chỉ tối đa 500 ký tự")
        String address,

        @Size(max = 20, message = "Mã số thuế tối đa 20 ký tự")
        String taxCode,

        /** Bỏ trống: tạo mới thì đang hoạt động, sửa thì giữ nguyên. */
        Boolean active
) {
}
