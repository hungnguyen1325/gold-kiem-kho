package vn.futurix.gold.features.partner.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.partner.entities.Customer;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua khách đã xóa mềm. */
public interface CustomerRepository extends JpaRepository<Customer, Long> {

    /**
     * Khách của các chi nhánh chưa xóa; lọc theo chi nhánh (null = mọi chi nhánh) và mã / tên / điện thoại / căn cước
     * (pattern "%từ khóa%" chữ thường, null = không lọc). Theo tên.
     */
    @Query("""
            select c from Customer c
            join fetch c.branch b
            left join fetch c.group
            where c.deletedAt is null and b.deletedAt is null
              and (:branchId is null or b.id = :branchId)
              and (:pattern is null or lower(c.code) like :pattern or lower(c.fullName) like :pattern
                   or lower(c.phone) like :pattern or lower(c.idCardNumber) like :pattern)
            order by c.fullName, c.code
            """)
    List<Customer> search(@Param("branchId") Long branchId, @Param("pattern") String pattern);

    Optional<Customer> findByUuidAndDeletedAtIsNull(UUID uuid);

    /** Mã duy nhất trong chi nhánh (khớp uq_customers_code). */
    boolean existsByBranch_IdAndCodeAndDeletedAtIsNull(Long branchId, String code);

    boolean existsByGroup_IdAndDeletedAtIsNull(Long groupId);
}
