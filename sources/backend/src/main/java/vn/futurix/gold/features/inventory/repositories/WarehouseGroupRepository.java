package vn.futurix.gold.features.inventory.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.futurix.gold.features.inventory.entities.WarehouseGroup;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua nhóm đã xóa mềm. */
public interface WarehouseGroupRepository extends JpaRepository<WarehouseGroup, Long> {

    /** Mọi nhóm kho (dùng chung cho các chi nhánh), theo tên. */
    List<WarehouseGroup> findByDeletedAtIsNullOrderByNameAsc();

    Optional<WarehouseGroup> findByUuidAndDeletedAtIsNull(UUID uuid);

    /** Mã duy nhất toàn hệ thống (khớp index uq_warehouse_groups_code). */
    boolean existsByCodeAndDeletedAtIsNull(String code);
}
