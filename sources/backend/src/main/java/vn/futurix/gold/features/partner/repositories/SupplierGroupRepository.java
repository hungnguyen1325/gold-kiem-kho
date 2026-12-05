package vn.futurix.gold.features.partner.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.futurix.gold.features.partner.entities.SupplierGroup;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua nhóm đã xóa mềm. */
public interface SupplierGroupRepository extends JpaRepository<SupplierGroup, Long> {

    List<SupplierGroup> findByDeletedAtIsNullOrderByNameAsc();

    Optional<SupplierGroup> findByUuidAndDeletedAtIsNull(UUID uuid);

    /** Mã duy nhất toàn hệ thống (nhóm dùng chung). */
    boolean existsByCodeAndDeletedAtIsNull(String code);
}
