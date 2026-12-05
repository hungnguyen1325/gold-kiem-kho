package vn.futurix.gold.features.employee.dtos;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import vn.futurix.gold.features.common.enums.Gender;

import java.time.LocalDate;

/** Người đang đăng nhập tự sửa hồ sơ của mình: không đổi tên đăng nhập, trạng thái. */
public record ProfileRequest(
        @NotBlank @Size(max = 255) String fullName,
        @Size(max = 20) String phone,
        @Email @Size(max = 255) String email,
        Gender gender,
        LocalDate birthDate,
        @Size(max = 500) String address) {
}
