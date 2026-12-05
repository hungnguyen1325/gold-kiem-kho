package vn.futurix.gold.features.partner.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.partner.entities.Supplier;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua nhà cung cấp đã xóa mềm. */
public interface SupplierRepository extends JpaRepository<Supplier, Long> {

    /**
     * Nhà cung cấp của các chi nhánh chưa xóa; lọc theo chi nhánh (null = mọi chi nhánh) và mã / tên / điện thoại
     * (pattern "%từ khóa%" chữ thường, null = không lọc). Theo chi nhánh rồi mã.
     */
    @Query("""
            select s from Supplier s
            join fetch s.branch b
            left join fetch s.group
            where s.deletedAt is null and b.deletedAt is null
              and (:branchId is null or b.id = :branchId)
              and (:pattern is null or lower(s.code) like :pattern or lower(s.name) like :pattern or lower(s.phone) like :pattern)
            order by b.code, s.code
            """)
    List<Supplier> search(@Param("branchId") Long branchId, @Param("pattern") String pattern);

    Optional<Supplier> findByUuidAndDeletedAtIsNull(UUID uuid);

    /** Mã duy nhất trong chi nhánh (khớp uq_suppliers_code). */
    boolean existsByBranch_IdAndCodeAndDeletedAtIsNull(Long branchId, String code);

    boolean existsByGroup_IdAndDeletedAtIsNull(Long groupId);
}
