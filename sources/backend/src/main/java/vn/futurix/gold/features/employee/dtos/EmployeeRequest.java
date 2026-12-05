package vn.futurix.gold.features.employee.dtos;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import vn.futurix.gold.features.auth.enums.AccountStatus;
import vn.futurix.gold.features.common.enums.Gender;

import java.time.LocalDate;

/**
 * Thêm / sửa nhân viên. Tên đăng nhập và mật khẩu chỉ dùng khi thêm mới:
 * khi sửa, tên đăng nhập giữ nguyên, mật khẩu đổi qua /employees/{id}/password.
 */
public record EmployeeRequest(
        @Size(max = 100)
        @Pattern(regexp = "^[A-Za-z0-9._-]*$", message = "Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch")
        String username,
        @Size(max = 100) String password,
        @NotBlank @Size(max = 255) String fullName,
        @Size(max = 20) String phone,
        @Email @Size(max = 255) String email,
        Gender gender,
        LocalDate birthDate,
        @Size(max = 500) String address,
        @NotNull AccountStatus status) {

    /** Phần hồ sơ cá nhân, dùng chung cách ghi với ProfileRequest. */
    public ProfileRequest profile() {
        return new ProfileRequest(fullName, phone, email, gender, birthDate, address);
    }
}
