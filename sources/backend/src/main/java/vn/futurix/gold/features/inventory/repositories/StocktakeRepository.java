package vn.futurix.gold.features.inventory.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.inventory.entities.Stocktake;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua phiếu đã xóa mềm. */
public interface StocktakeRepository extends JpaRepository<Stocktake, Long> {

    /** Tìm phiếu, mới nhất trước; tối đa 1000. pattern: số phiếu / ghi chú. */
    @Query("""
            select d from Stocktake d join fetch d.branch b
            where d.deletedAt is null and (:branchId is null or b.id = :branchId)
              and d.stocktakeDate >= :from and d.stocktakeDate <= :to
              and (:pattern is null or lower(d.stocktakeNo) like :pattern or lower(coalesce(d.note, '')) like :pattern)
            order by d.stocktakeDate desc, d.id desc
            limit 1000
            """)
    List<Stocktake> search(@Param("branchId") Long branchId, @Param("from") LocalDate from, @Param("to") LocalDate to, @Param("pattern") String pattern);

    Optional<Stocktake> findByUuidAndDeletedAtIsNull(UUID uuid);
}
