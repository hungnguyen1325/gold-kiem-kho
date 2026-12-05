package vn.futurix.gold.features.employee.dtos;

import vn.futurix.gold.features.auth.entities.Account;
import vn.futurix.gold.features.auth.entities.AccountProfile;
import vn.futurix.gold.features.auth.enums.AccountStatus;
import vn.futurix.gold.features.common.enums.Gender;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

/** Nhân viên = tài khoản đăng nhập + hồ sơ. self = chính người đang đăng nhập. */
public record EmployeeResponse(
        UUID id,
        String username,
        AccountStatus status,
        OffsetDateTime lastLoginAt,
        String fullName,
        String phone,
        String email,
        Gender gender,
        LocalDate birthDate,
        String address,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        boolean self) {

    public static EmployeeResponse of(Account a, AccountProfile p, Long currentId) {
        return new EmployeeResponse(
                a.getUuid(), a.getUsername(), a.getStatus(), a.getLastLoginAt(),
                p == null ? null : p.getFullName(),
                p == null ? null : p.getPhone(),
                p == null ? null : p.getEmail(),
                p == null ? null : p.getGender(),
                p == null ? null : p.getBirthDate(),
                p == null ? null : p.getAddress(),
                a.getCreatedAt(), a.getUpdatedAt(),
                a.getId().equals(currentId));
    }
}
