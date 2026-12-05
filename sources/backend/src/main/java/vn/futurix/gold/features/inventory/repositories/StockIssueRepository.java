package vn.futurix.gold.features.inventory.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.inventory.entities.IssueLine;
import vn.futurix.gold.features.inventory.entities.StockIssue;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua phiếu xuất đã xóa mềm. */
public interface StockIssueRepository extends JpaRepository<StockIssue, Long> {

    /** Tìm phiếu, mới nhất trước; tối đa 1000. pattern: số phiếu / ghi chú. */
    @Query("""
            select d from StockIssue d join fetch d.branch b left join fetch d.supplier
            where d.deletedAt is null and (:branchId is null or b.id = :branchId)
              and d.issueDate >= :from and d.issueDate <= :to
              and (:pattern is null or lower(d.issueNo) like :pattern or lower(coalesce(d.note, '')) like :pattern)
            order by d.issueDate desc, d.id desc
            limit 1000
            """)
    List<StockIssue> search(@Param("branchId") Long branchId, @Param("from") LocalDate from, @Param("to") LocalDate to, @Param("pattern") String pattern);

    Optional<StockIssue> findByUuidAndDeletedAtIsNull(UUID uuid);

    /** Toàn bộ dòng phiếu xuất trong kỳ cho báo cáo; tối đa 20.000 dòng. */
    @Query("""
            select l from IssueLine l
            join fetch l.issue i
            join fetch i.branch b
            left join fetch i.supplier s
            join fetch l.product p
            join fetch p.group
            join fetch p.goldType
            join fetch l.warehouse w
            where i.deletedAt is null and b.deletedAt is null
              and (:branchId is null or b.id = :branchId)
              and i.issueDate >= :from and i.issueDate <= :to
            order by i.issueDate desc, i.id desc, l.lineNo asc
            limit 20000
            """)
    List<IssueLine> reportLines(@Param("branchId") Long branchId,
                                @Param("from") LocalDate from,
                                @Param("to") LocalDate to);
}
