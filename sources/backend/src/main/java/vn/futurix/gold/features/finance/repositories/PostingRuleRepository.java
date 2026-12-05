package vn.futurix.gold.features.finance.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import vn.futurix.gold.features.finance.entities.PostingRule;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Mọi truy vấn bỏ qua định khoản đã xóa mềm. */
public interface PostingRuleRepository extends JpaRepository<PostingRule, Long> {

    @Query("select r from PostingRule r left join fetch r.account where r.deletedAt is null order by r.code")
    List<PostingRule> listAll();

    Optional<PostingRule> findByUuidAndDeletedAtIsNull(UUID uuid);

    Optional<PostingRule> findFirstByCodeIgnoreCaseAndDeletedAtIsNull(String code);

    boolean existsByCodeIgnoreCaseAndDeletedAtIsNull(String code);

    boolean existsByAccount_IdAndDeletedAtIsNull(Long accountId);
}
