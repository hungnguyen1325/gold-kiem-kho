package vn.futurix.gold.features.finance.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import vn.futurix.gold.features.finance.entities.LedgerAccount;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua tài khoản đã xóa mềm. */
public interface LedgerAccountRepository extends JpaRepository<LedgerAccount, Long> {

    @Query("select a from LedgerAccount a left join fetch a.parent where a.deletedAt is null order by a.code")
    List<LedgerAccount> listAll();

    Optional<LedgerAccount> findByUuidAndDeletedAtIsNull(UUID uuid);

    boolean existsByCodeIgnoreCaseAndDeletedAtIsNull(String code);

    boolean existsByParent_IdAndDeletedAtIsNull(Long parentId);
}
