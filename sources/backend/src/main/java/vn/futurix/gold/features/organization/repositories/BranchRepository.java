package vn.futurix.gold.features.organization.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.organization.entities.Branch;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua chi nhánh đã xóa mềm (deleted_at có giá trị). */
public interface BranchRepository extends JpaRepository<Branch, Long> {

    /**
     * Tìm theo mã / tên (pattern dạng "%từ khóa%" chữ thường, null = không lọc) và trạng thái (null = tất cả).
     * Chi nhánh chính lên đầu, sau đó theo mã.
     */
    @Query("""
            select b from Branch b
            left join fetch b.group
            where b.deletedAt is null
              and (:active is null or b.isActive = :active)
              and (:pattern is null or lower(b.code) like :pattern or lower(b.name) like :pattern)
            order by b.isMain desc, b.code
            """)
    List<Branch> search(@Param("pattern") String pattern, @Param("active") Boolean active);

    Optional<Branch> findByUuidAndDeletedAtIsNull(UUID uuid);

    Optional<Branch> findByIsMainTrueAndDeletedAtIsNull();

    boolean existsByDeletedAtIsNull();

    /** Mã duy nhất trong các chi nhánh chưa xóa (khớp index uq_branches_code). */
    boolean existsByCodeAndDeletedAtIsNull(String code);

    /** Nhóm còn chi nhánh (chưa xóa) thì không xóa được nhóm. */
    boolean existsByGroup_IdAndDeletedAtIsNull(Long groupId);
}
