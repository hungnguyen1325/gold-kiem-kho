package vn.futurix.gold.features.inventory.dtos;

import vn.futurix.gold.features.inventory.entities.Warehouse;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

/** Kho trả cho client: các id là uuid, không đưa id nội bộ ra ngoài. */
public record WarehouseResponse(
        UUID id,
        UUID branchId,
        /** uuid nhóm kho (dùng chung); null = chưa phân nhóm. */
        UUID groupId,
        String code,
        String name,
        String address,
        String description,
        boolean active,
        OffsetDateTime createdAt,
        /** Tên người tạo (họ tên, hoặc tên đăng nhập); null nếu không rõ. */
        String createdBy,
        OffsetDateTime updatedAt,
        /** Tên người sửa gần nhất. */
        String updatedBy
) {
    /** `names`: id tài khoản -> tên hiển thị (AccountNameService). */
    public static WarehouseResponse of(Warehouse w, Map<Long, String> names) {
        return new WarehouseResponse(w.getUuid(), w.getBranch().getUuid(), w.getGroup() == null ? null : w.getGroup().getUuid(),
                w.getCode(), w.getName(), w.getAddress(), w.getDescription(),
                Boolean.TRUE.equals(w.getIsActive()),
                w.getCreatedAt(), names.get(w.getCreatedBy()), w.getUpdatedAt(), names.get(w.getUpdatedBy()));
    }
}
