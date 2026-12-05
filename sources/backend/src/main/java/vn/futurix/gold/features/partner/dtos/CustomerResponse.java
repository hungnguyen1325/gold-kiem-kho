package vn.futurix.gold.features.partner.dtos;

import vn.futurix.gold.features.common.enums.Gender;
import vn.futurix.gold.features.partner.entities.Customer;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

/** Khách hàng trả cho client: các id là uuid. */
public record CustomerResponse(
        UUID id,
        UUID branchId,
        UUID groupId,
        String code,
        String fullName,
        String phone,
        String email,
        Gender gender,
        LocalDate birthDate,
        String address,
        String idCardNumber,
        LocalDate idCardIssuedDate,
        String idCardIssuedPlace,
        String taxCode,
        String note,
        boolean active,
        OffsetDateTime createdAt,
        String createdBy,
        OffsetDateTime updatedAt,
        String updatedBy
) {
    public static CustomerResponse of(Customer c, Map<Long, String> names) {
        return new CustomerResponse(c.getUuid(), c.getBranch().getUuid(), c.getGroup() == null ? null : c.getGroup().getUuid(),
                c.getCode(), c.getFullName(), c.getPhone(), c.getEmail(), c.getGender(), c.getBirthDate(), c.getAddress(),
                c.getIdCardNumber(), c.getIdCardIssuedDate(), c.getIdCardIssuedPlace(), c.getTaxCode(), c.getNote(),
                Boolean.TRUE.equals(c.getIsActive()),
                c.getCreatedAt(), names.get(c.getCreatedBy()), c.getUpdatedAt(), names.get(c.getUpdatedBy()));
    }
}
