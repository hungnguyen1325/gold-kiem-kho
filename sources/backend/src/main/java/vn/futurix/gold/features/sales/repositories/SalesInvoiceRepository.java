package vn.futurix.gold.features.sales.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.sales.entities.SalesInvoice;
import vn.futurix.gold.features.sales.entities.SalesInvoiceLine;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua hóa đơn đã xóa mềm. */
public interface SalesInvoiceRepository extends JpaRepository<SalesInvoice, Long> {

    /**
     * Tìm hóa đơn, mới nhất trước; tối đa 1000. Tham số null = không lọc.
     *   from / to: ngày hóa đơn (gồm cả hai đầu); pattern: số hóa đơn / tên, điện thoại khách / ghi chú;
     *   product: hóa đơn có dòng khớp mã / tên hàng.
     */
    @Query("""
            select i from SalesInvoice i
            join fetch i.branch b
            left join fetch i.customer
            left join fetch i.sellWarehouse
            left join fetch i.buyWarehouse
            left join fetch i.saleRule
            left join fetch i.buyRule
            left join fetch i.transferMethod
            where b.deletedAt is null
              and ((:status = 'ALL' and i.deletedAt is null) or i.status = :status)
              and (:branchId is null or b.id = :branchId)
              and i.invoiceDate >= :from and i.invoiceDate <= :to
              and (:customerId is null or i.customer.id = :customerId)
              and (:pattern is null or lower(i.invoiceNo) like :pattern or lower(coalesce(i.customerName, '')) like :pattern
                   or lower(coalesce(i.customerPhone, '')) like :pattern or lower(coalesce(i.note, '')) like :pattern)
              and (:product is null or exists (
                    select 1 from SalesInvoiceLine l where l.invoice = i and (lower(l.code) like :product or lower(l.name) like :product)))
            order by i.invoiceDate desc, i.id desc
            limit 1000
            """)
    List<SalesInvoice> search(@Param("branchId") Long branchId, @Param("from") LocalDate from, @Param("to") LocalDate to,
                              @Param("customerId") Long customerId, @Param("pattern") String pattern, @Param("product") String product, @Param("status") String status);

    /**
     * Toàn bộ dòng hóa đơn trong kỳ, kèm đầu hóa đơn, món và nhóm hàng (để lấy tiền vốn).
     * Mới nhất trước; tối đa 20.000 dòng. Tham số null = không lọc.
     */
    @Query("""
            select l from SalesInvoiceLine l
            join fetch l.invoice i
            left join fetch i.customer
            left join fetch l.product p
            left join fetch p.group
            where i.deletedAt is null and i.status = 'SETTLED'
              and (:branchId is null or i.branch.id = :branchId)
              and i.invoiceDate >= :from and i.invoiceDate <= :to
            order by i.invoiceDate desc, i.id desc, l.lineNo asc
            limit 20000
            """)
    List<SalesInvoiceLine> reportLines(@Param("branchId") Long branchId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    Optional<SalesInvoice> findByUuidAndDeletedAtIsNull(UUID uuid);
    Optional<SalesInvoice> findByUuid(UUID uuid);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from SalesInvoice i where i.uuid = :id and i.deletedAt is null")
    Optional<SalesInvoice> lockInvoice(@Param("id") UUID id);

    /** Hóa đơn chưa xóa của chi nhánh trong một ngày (chốt ca). */
    @Query("select i from SalesInvoice i where i.deletedAt is null and i.status = 'SETTLED' and i.branch.id = :branchId and i.invoiceDate = :date")
    List<SalesInvoice> ofDay(@Param("branchId") Long branchId, @Param("date") LocalDate date);

    /** Có hóa đơn (chưa xóa) dùng định khoản này làm hình thức bán / mua. */
    @Query("select count(i) > 0 from SalesInvoice i where i.deletedAt is null and (i.saleRule.id = :ruleId or i.buyRule.id = :ruleId)")
    boolean usesRule(@Param("ruleId") Long ruleId);

    /** Có hóa đơn (chưa xóa) nhận chuyển khoản qua hình thức này. */
    @Query("select count(i) > 0 from SalesInvoice i where i.deletedAt is null and i.transferMethod.id = :methodId")
    boolean usesMethod(@Param("methodId") Long methodId);

    /** Số hóa đơn lớn nhất dạng `prefix` + 4 số (vd. "HD2612" → HD26120001) trong chi nhánh, kể cả hóa đơn đã xóa. */
    @Query(value = "select max(invoice_no) from sales.invoices where branch_id = :branchId and invoice_no ~ ('^' || :prefix || '[0-9]{4}$')", nativeQuery = true)
    String maxInvoiceNo(@Param("branchId") Long branchId, @Param("prefix") String prefix);

    /** Khóa đánh số hóa đơn của chi nhánh tới hết transaction. */
    @Query(value = "select 1 from (select pg_advisory_xact_lock(16001, cast(:branchId as integer))) x", nativeQuery = true)
    Integer lockNumbering(@Param("branchId") Long branchId);
}
