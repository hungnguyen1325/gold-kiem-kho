package vn.futurix.gold.features.organization.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.organization.entities.BranchGroup;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua nhóm đã xóa mềm. */
public interface BranchGroupRepository extends JpaRepository<BranchGroup, Long> {

    @Query("select g from BranchGroup g left join fetch g.parent where g.deletedAt is null order by g.sortOrder, g.name")
    List<BranchGroup> findAllActive();

    Optional<BranchGroup> findByUuidAndDeletedAtIsNull(UUID uuid);

    boolean existsByParent_IdAndDeletedAtIsNull(Long parentId);

    /** Tên trùng (không phân biệt hoa thường) trong cùng nhóm cha (null = gốc), trừ nhóm `excludeId`. */
    @Query("""
            select count(g) > 0 from BranchGroup g
            where g.deletedAt is null
              and lower(g.name) = lower(:name)
              and ((:parentId is null and g.parent is null) or g.parent.id = :parentId)
              and (:excludeId is null or g.id <> :excludeId)
            """)
    boolean existsSiblingName(@Param("parentId") Long parentId, @Param("name") String name, @Param("excludeId") Long excludeId);

    /** Thứ tự lớn nhất trong cùng nhóm cha: nhóm mới xếp cuối. */
    @Query("""
            select coalesce(max(g.sortOrder), 0) from BranchGroup g
            where g.deletedAt is null and ((:parentId is null and g.parent is null) or g.parent.id = :parentId)
            """)
    int maxSortOrder(@Param("parentId") Long parentId);
}
