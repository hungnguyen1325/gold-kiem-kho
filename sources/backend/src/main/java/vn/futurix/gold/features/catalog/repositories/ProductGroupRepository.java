package vn.futurix.gold.features.catalog.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.catalog.entities.ProductGroup;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua nhóm đã xóa mềm. */
public interface ProductGroupRepository extends JpaRepository<ProductGroup, Long> {

    @Query("""
            select g from ProductGroup g
            left join fetch g.parent
            left join fetch g.defaultGoldType
            where g.deletedAt is null
            order by g.sortOrder, g.name
            """)
    List<ProductGroup> findAllActive();

    Optional<ProductGroup> findByUuidAndDeletedAtIsNull(UUID uuid);

    boolean existsByCodeAndDeletedAtIsNull(String code);

    boolean existsByParent_IdAndDeletedAtIsNull(Long parentId);

    boolean existsByDefaultGoldType_IdAndDeletedAtIsNull(Long goldTypeId);

    /** Thứ tự lớn nhất trong cùng nhóm cha (null = gốc): nhóm mới xếp cuối. */
    @Query("""
            select coalesce(max(g.sortOrder), 0) from ProductGroup g
            where g.deletedAt is null and ((:parentId is null and g.parent is null) or g.parent.id = :parentId)
            """)
    int maxSortOrder(@Param("parentId") Long parentId);
}
