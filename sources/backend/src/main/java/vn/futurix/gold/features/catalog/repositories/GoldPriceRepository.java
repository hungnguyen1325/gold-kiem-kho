package vn.futurix.gold.features.catalog.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.catalog.entities.GoldPrice;

import java.time.OffsetDateTime;
import java.util.List;

public interface GoldPriceRepository extends JpaRepository<GoldPrice, Long> {

    /** Giá hiện tại của mỗi tuổi vàng: dòng mới nhất đã có hiệu lực tới `now` (như view catalog.v_current_gold_prices). */
    @Query("""
            select p from GoldPrice p
            where p.effectiveAt <= :now
              and p.effectiveAt = (select max(p2.effectiveAt) from GoldPrice p2
                                   where p2.goldType = p.goldType and p2.effectiveAt <= :now)
            """)
    List<GoldPrice> findCurrent(@Param("now") OffsetDateTime now);

    /** Lịch sử giá của một tuổi vàng, mới nhất trước. */
    List<GoldPrice> findTop200ByGoldType_IdOrderByEffectiveAtDesc(Long goldTypeId);

    boolean existsByGoldType_IdAndEffectiveAt(Long goldTypeId, OffsetDateTime effectiveAt);
}
