package vn.futurix.gold.features.employee.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Tự đổi mật khẩu: phải nhập đúng mật khẩu hiện tại. Độ dài tối thiểu do EmployeeService kiểm tra. */
public record ChangePasswordRequest(
        @NotBlank @Size(max = 100) String currentPassword,
        @NotBlank @Size(max = 100) String newPassword) {
}
