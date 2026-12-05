package vn.futurix.gold.features.catalog.repositories;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.catalog.entities.Product;
import vn.futurix.gold.features.catalog.enums.ProductStatus;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua hàng đã xóa mềm. */
public interface ProductRepository extends JpaRepository<Product, Long> {

    /**
     * Lọc theo chi nhánh, nhóm (allGroups = false: chỉ các id trong groupIds, gồm cả nhóm con), trạng thái
     * và mã / mã vạch / tên (pattern "%từ khóa%" chữ thường). Tham số null = không lọc. Hàng mới trước.
     */
    @Query("""
            select p from Product p
            join fetch p.branch b
            join fetch p.group
            join fetch p.goldType
            join fetch p.unit
            left join fetch p.warehouse
            left join fetch p.supplier
            where p.deletedAt is null
              and (:branchId is null or b.id = :branchId)
              and (:allGroups = true or p.group.id in :groupIds)
              and (:allStatuses = true or p.status = :status)
              and (:pattern is null or lower(p.code) like :pattern or lower(p.barcode) like :pattern or lower(p.name) like :pattern)
            order by p.id desc
            """)
    List<Product> search(@Param("branchId") Long branchId, @Param("allGroups") boolean allGroups, @Param("groupIds") Collection<Long> groupIds,
                         @Param("allStatuses") boolean allStatuses, @Param("status") ProductStatus status, @Param("pattern") String pattern);

    Optional<Product> findByUuidAndDeletedAtIsNull(UUID uuid);

    /** Tra đúng mã hàng hoặc mã vạch trong chi nhánh (`code` chữ thường); khớp mã hàng xếp trước. */
    @Query("""
            select p from Product p
            join fetch p.branch b
            join fetch p.group
            join fetch p.goldType
            join fetch p.unit
            left join fetch p.warehouse
            left join fetch p.supplier
            where p.deletedAt is null and b.id = :branchId
              and (lower(p.code) = :code or lower(p.barcode) = :code)
            order by case when lower(p.code) = :code then 0 else 1 end, p.id desc
            """)
    List<Product> lookup(@Param("branchId") Long branchId, @Param("code") String code);

    /** Món đang trong kho của chi nhánh (warehouseId null = mọi kho), để kiểm kho. */
    @Query("""
            select p from Product p
            where p.deletedAt is null and p.branch.id = :branchId and p.status = :status
              and (:warehouseId is null or p.warehouse.id = :warehouseId)
            """)
    List<Product> inStock(@Param("branchId") Long branchId, @Param("warehouseId") Long warehouseId, @Param("status") ProductStatus status);

    /** Khóa ghi các món (tới hết transaction), theo thứ tự id để hai giao dịch không khóa chéo nhau. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.uuid in :uuids order by p.id")
    List<Product> lockByUuids(@Param("uuids") Collection<UUID> uuids);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.id in :ids order by p.id")
    List<Product> lockByIds(@Param("ids") Collection<Long> ids);

    List<Product> findByUuidInAndDeletedAtIsNull(Collection<UUID> uuids);

    /** Mã duy nhất trong chi nhánh (khớp uq_products_code). */
    boolean existsByBranch_IdAndCodeAndDeletedAtIsNull(Long branchId, String code);

    /** Mã vạch duy nhất trong chi nhánh (khớp uq_products_barcode), trừ hàng `excludeId`. */
    @Query("""
            select count(p) > 0 from Product p
            where p.deletedAt is null and p.branch.id = :branchId and p.barcode = :barcode
              and (:excludeId is null or p.id <> :excludeId)
            """)
    boolean existsBarcode(@Param("branchId") Long branchId, @Param("barcode") String barcode, @Param("excludeId") Long excludeId);

    boolean existsByUnit_IdAndDeletedAtIsNull(Long unitId);

    boolean existsByGoldType_IdAndDeletedAtIsNull(Long goldTypeId);

    boolean existsByGroup_IdAndDeletedAtIsNull(Long groupId);

    boolean existsBySupplier_IdAndDeletedAtIsNull(Long supplierId);
}
