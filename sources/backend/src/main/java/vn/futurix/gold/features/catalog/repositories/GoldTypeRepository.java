package vn.futurix.gold.features.catalog.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import vn.futurix.gold.features.catalog.entities.GoldType;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua tuổi vàng đã xóa mềm. */
public interface GoldTypeRepository extends JpaRepository<GoldType, Long> {

    List<GoldType> findByDeletedAtIsNullOrderBySortOrderAscCodeAsc();

    Optional<GoldType> findByUuidAndDeletedAtIsNull(UUID uuid);

    boolean existsByCodeAndDeletedAtIsNull(String code);

    @Query("select coalesce(max(t.sortOrder), 0) from GoldType t where t.deletedAt is null")
    int maxSortOrder();
}
