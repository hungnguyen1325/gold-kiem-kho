package vn.futurix.gold.features.finance.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import vn.futurix.gold.features.finance.entities.PaymentMethod;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua hình thức đã xóa mềm. */
public interface PaymentMethodRepository extends JpaRepository<PaymentMethod, Long> {

    @Query("select m from PaymentMethod m left join fetch m.postingRule where m.deletedAt is null order by m.sortOrder, m.name")
    List<PaymentMethod> listAll();

    Optional<PaymentMethod> findByUuidAndDeletedAtIsNull(UUID uuid);

    boolean existsByCodeIgnoreCaseAndDeletedAtIsNull(String code);

    boolean existsByPostingRule_IdAndDeletedAtIsNull(Long ruleId);

    @Query("select coalesce(max(m.sortOrder), 0) from PaymentMethod m where m.deletedAt is null")
    int maxSortOrder();
}
