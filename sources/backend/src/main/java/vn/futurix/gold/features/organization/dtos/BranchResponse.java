package vn.futurix.gold.features.organization.dtos;

import vn.futurix.gold.features.organization.entities.Branch;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

/** Chi nhánh trả cho client: id là uuid, không đưa id nội bộ ra ngoài. */
public record BranchResponse(
        UUID id,
        /** uuid nhóm chi nhánh; null = chưa phân nhóm. */
        UUID groupId,
        String code,
        String name,
        String phone,
        String email,
        String address,
        String taxCode,
        boolean main,
        boolean active,
        OffsetDateTime createdAt,
        /** Tên người tạo (họ tên, hoặc tên đăng nhập); null nếu không rõ. */
        String createdBy,
        OffsetDateTime updatedAt,
        /** Tên người sửa gần nhất. */
        String updatedBy
) {
    /** `names`: id tài khoản -> tên hiển thị (AccountNameService). */
    public static BranchResponse of(Branch b, Map<Long, String> names) {
        return new BranchResponse(b.getUuid(), b.getGroup() == null ? null : b.getGroup().getUuid(), b.getCode(), b.getName(), b.getPhone(), b.getEmail(), b.getAddress(),
                b.getTaxCode(), Boolean.TRUE.equals(b.getIsMain()), Boolean.TRUE.equals(b.getIsActive()),
                b.getCreatedAt(), names.get(b.getCreatedBy()), b.getUpdatedAt(), names.get(b.getUpdatedBy()));
    }
}
