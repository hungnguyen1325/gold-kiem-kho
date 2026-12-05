package vn.futurix.gold.features.auth.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.futurix.gold.features.auth.entities.Account;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AccountRepository extends JpaRepository<Account, Long> {

    /** Tên đăng nhập không phân biệt hoa thường (khớp index uq_accounts_username), bỏ qua tài khoản đã xóa. */
    @Query("select a from Account a where lower(a.username) = lower(:username) and a.deletedAt is null")
    Optional<Account> findByUsername(@Param("username") String username);

    Optional<Account> findByUuidAndDeletedAtIsNull(UUID uuid);

    /** Mọi tài khoản chưa xóa, theo tên đăng nhập (màn Nhân viên). */
    @Query("select a from Account a where a.deletedAt is null order by lower(a.username)")
    List<Account> listActive();

    @Modifying
    @Query(value = "UPDATE auth.accounts SET last_login_at = now() WHERE id = :id", nativeQuery = true)
    int updateLastLoginAt(@Param("id") Long id);
}
