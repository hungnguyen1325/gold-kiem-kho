package vn.futurix.gold.features.partner.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.futurix.gold.features.partner.entities.CustomerGroup;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua nhóm đã xóa mềm. */
public interface CustomerGroupRepository extends JpaRepository<CustomerGroup, Long> {

    List<CustomerGroup> findByDeletedAtIsNullOrderByNameAsc();

    Optional<CustomerGroup> findByUuidAndDeletedAtIsNull(UUID uuid);

    /** Mã duy nhất toàn hệ thống (nhóm dùng chung). */
    boolean existsByCodeAndDeletedAtIsNull(String code);
}
