package vn.futurix.gold.features.finance.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.finance.entities.CashVoucher;
import vn.futurix.gold.features.finance.enums.VoucherKind;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua phiếu đã xóa mềm. */
public interface CashVoucherRepository extends JpaRepository<CashVoucher, Long> {

    /** Tìm phiếu, mới nhất trước; tối đa 1000. allKinds = true: cả thu lẫn chi. pattern: số phiếu / người nộp nhận / lý do / ghi chú. */
    @Query("""
            select v from CashVoucher v
            join fetch v.branch b
            join fetch v.paymentMethod
            left join fetch v.postingRule
            where v.deletedAt is null
              and (:branchId is null or b.id = :branchId)
              and v.voucherDate >= :from and v.voucherDate <= :to
              and (:allKinds = true or v.kind = :kind)
              and (:pattern is null or lower(v.voucherNo) like :pattern or lower(coalesce(v.partnerName, '')) like :pattern
                   or lower(v.reason) like :pattern or lower(coalesce(v.note, '')) like :pattern)
            order by v.voucherDate desc, v.id desc
            limit 1000
            """)
    List<CashVoucher> search(@Param("branchId") Long branchId, @Param("from") LocalDate from, @Param("to") LocalDate to,
                             @Param("allKinds") boolean allKinds, @Param("kind") VoucherKind kind, @Param("pattern") String pattern);

    @Query("select v from CashVoucher v join fetch v.paymentMethod where v.deletedAt is null and v.invoiceId is null and v.branch.id = :branchId and v.voucherDate = :date")
    List<CashVoucher> ofDay(@Param("branchId") Long branchId, @Param("date") LocalDate date);

    Optional<CashVoucher> findByUuidAndDeletedAtIsNull(UUID uuid);

    boolean existsByPaymentMethod_IdAndDeletedAtIsNull(Long methodId);

    boolean existsByPostingRule_IdAndDeletedAtIsNull(Long ruleId);
}
