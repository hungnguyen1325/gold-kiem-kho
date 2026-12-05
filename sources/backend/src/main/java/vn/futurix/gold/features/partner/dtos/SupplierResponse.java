package vn.futurix.gold.features.partner.dtos;

import vn.futurix.gold.features.partner.entities.Supplier;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

/** Nhà cung cấp trả cho client: các id là uuid. */
public record SupplierResponse(
        UUID id,
        UUID branchId,
        UUID groupId,
        String code,
        String name,
        String contactPerson,
        String phone,
        String email,
        String address,
        String taxCode,
        String note,
        boolean active,
        OffsetDateTime createdAt,
        String createdBy,
        OffsetDateTime updatedAt,
        String updatedBy
) {
    public static SupplierResponse of(Supplier s, Map<Long, String> names) {
        return new SupplierResponse(s.getUuid(), s.getBranch().getUuid(), s.getGroup() == null ? null : s.getGroup().getUuid(),
                s.getCode(), s.getName(), s.getContactPerson(), s.getPhone(), s.getEmail(), s.getAddress(), s.getTaxCode(), s.getNote(),
                Boolean.TRUE.equals(s.getIsActive()),
                s.getCreatedAt(), names.get(s.getCreatedBy()), s.getUpdatedAt(), names.get(s.getUpdatedBy()));
    }
}
