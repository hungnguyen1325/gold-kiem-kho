package vn.futurix.gold.features.employee.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Đặt lại mật khẩu cho nhân viên. */
public record PasswordRequest(@NotBlank @Size(min = 6, max = 100) String password) {
}
