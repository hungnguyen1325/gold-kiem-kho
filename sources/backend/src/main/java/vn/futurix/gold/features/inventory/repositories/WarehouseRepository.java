package vn.futurix.gold.features.inventory.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.inventory.entities.Warehouse;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua kho đã xóa mềm (deleted_at có giá trị). */
public interface WarehouseRepository extends JpaRepository<Warehouse, Long> {

    /**
     * Kho của các chi nhánh chưa xóa. Lọc theo chi nhánh (null = mọi chi nhánh), mã / tên (pattern "%từ khóa%" chữ thường, null = không lọc)
     * và trạng thái (null = tất cả). Theo chi nhánh rồi theo mã.
     */
    @Query("""
            select w from Warehouse w
            join fetch w.branch b
            left join fetch w.group
            where w.deletedAt is null and b.deletedAt is null
              and (:branchId is null or b.id = :branchId)
              and (:active is null or w.isActive = :active)
              and (:pattern is null or lower(w.code) like :pattern or lower(w.name) like :pattern)
            order by b.code, w.code
            """)
    List<Warehouse> search(@Param("branchId") Long branchId, @Param("pattern") String pattern, @Param("active") Boolean active);

    Optional<Warehouse> findByUuidAndDeletedAtIsNull(UUID uuid);

    /** Mã duy nhất trong chi nhánh (khớp index uq_warehouses_code). */
    boolean existsByBranch_IdAndCodeAndDeletedAtIsNull(Long branchId, String code);

    /** Nhóm còn kho (chưa xóa) thì không xóa được nhóm. */
    boolean existsByGroup_IdAndDeletedAtIsNull(Long groupId);

    /** Kho còn hàng đang tồn (catalog.products, status IN_STOCK) thì không xóa được. */
    @Query(value = """
            select exists (select 1 from catalog.products p
                           where p.warehouse_id = :warehouseId and p.deleted_at is null and p.status = 'IN_STOCK')
            """, nativeQuery = true)
    boolean hasStock(@Param("warehouseId") Long warehouseId);
}
