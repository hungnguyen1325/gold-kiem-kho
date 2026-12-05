package vn.futurix.gold.features.catalog.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import vn.futurix.gold.features.catalog.entities.Unit;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua đơn vị đã xóa mềm. */
public interface UnitRepository extends JpaRepository<Unit, Long> {

    List<Unit> findByDeletedAtIsNullOrderBySortOrderAscNameAsc();

    Optional<Unit> findByUuidAndDeletedAtIsNull(UUID uuid);

    boolean existsByCodeAndDeletedAtIsNull(String code);

    @Query("select coalesce(max(u.sortOrder), 0) from Unit u where u.deletedAt is null")
    int maxSortOrder();
}
