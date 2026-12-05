package vn.futurix.gold.features.finance.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.finance.entities.ShiftClosing;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ShiftClosingRepository extends JpaRepository<ShiftClosing, Long> {

    @Query("""
            select s from ShiftClosing s join fetch s.branch b
            where s.deletedAt is null and (:branchId is null or b.id = :branchId)
              and s.closingDate >= :from and s.closingDate <= :to
            order by s.closingDate desc, s.id desc
            limit 1000
            """)
    List<ShiftClosing> search(@Param("branchId") Long branchId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    Optional<ShiftClosing> findByUuidAndDeletedAtIsNull(UUID uuid);
}
