package vn.futurix.gold.features.inventory.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.inventory.entities.Receipt;
import vn.futurix.gold.features.inventory.entities.ReceiptLine;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua phiếu đã xóa mềm. */
public interface ReceiptRepository extends JpaRepository<Receipt, Long> {

    /**
     * Tìm phiếu, mới nhất trước; tối đa 1000 phiếu. Tham số null = không lọc theo tiêu chí đó.
     *   from / to: ngày chứng từ (gồm cả hai đầu); pattern: số phiếu / ghi chú;
     *   groupIds: phiếu có ít nhất một món thuộc các nhóm này; product: phiếu có món khớp mã / mã vạch / tên.
     */
    @Query("""
            select r from Receipt r
            join fetch r.branch b
            join fetch r.warehouse w
            left join fetch r.supplier s
            where r.deletedAt is null and b.deletedAt is null
              and (:branchId is null or b.id = :branchId)
              and r.receiptDate >= :from and r.receiptDate <= :to
              and (:warehouseId is null or w.id = :warehouseId)
              and (:supplierId is null or s.id = :supplierId)
              and (:pattern is null or lower(r.receiptNo) like :pattern or lower(coalesce(r.note, '')) like :pattern)
              and (:allGroups = true or exists (
                    select 1 from ReceiptLine l where l.receipt = r and l.product.group.id in :groupIds))
              and (:product is null or exists (
                    select 1 from ReceiptLine l2 where l2.receipt = r
                      and (lower(l2.product.code) like :product or lower(l2.product.barcode) like :product or lower(l2.product.name) like :product)))
            order by r.receiptDate desc, r.id desc
            limit 1000
            """)
    List<Receipt> search(@Param("branchId") Long branchId, @Param("from") LocalDate from, @Param("to") LocalDate to,
                         @Param("warehouseId") Long warehouseId, @Param("supplierId") Long supplierId, @Param("pattern") String pattern,
                         @Param("allGroups") boolean allGroups, @Param("groupIds") Collection<Long> groupIds, @Param("product") String product);

    /** Toàn bộ dòng phiếu nhập trong kỳ cho báo cáo; tối đa 20.000 dòng. */
    @Query("""
            select l from ReceiptLine l
            join fetch l.receipt r
            join fetch r.branch b
            join fetch r.warehouse w
            left join fetch r.supplier s
            join fetch l.product p
            join fetch p.group
            join fetch p.goldType
            where r.deletedAt is null and b.deletedAt is null
              and (:branchId is null or b.id = :branchId)
              and r.receiptDate >= :from and r.receiptDate <= :to
            order by r.receiptDate desc, r.id desc, l.lineNo asc
            limit 20000
            """)
    List<ReceiptLine> reportLines(@Param("branchId") Long branchId,
                                  @Param("from") LocalDate from,
                                  @Param("to") LocalDate to);

    Optional<Receipt> findByUuidAndDeletedAtIsNull(UUID uuid);

    /** Số phiếu lớn nhất có đầu `prefix` (vd. "PN2612-") trong chi nhánh, kể cả phiếu đã xóa. */
    @Query(value = "select max(receipt_no) from inventory.receipts where branch_id = :branchId and receipt_no like :prefix || '%'", nativeQuery = true)
    String maxReceiptNo(@Param("branchId") Long branchId, @Param("prefix") String prefix);

    /** Khóa đánh số phiếu của chi nhánh tới hết transaction (hai người lưu cùng lúc không trùng số). */
    @Query(value = "select 1 from (select pg_advisory_xact_lock(14001, cast(:branchId as integer))) x", nativeQuery = true)
    Integer lockNumbering(@Param("branchId") Long branchId);
}
