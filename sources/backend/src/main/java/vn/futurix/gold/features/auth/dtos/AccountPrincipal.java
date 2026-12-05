package vn.futurix.gold.features.auth.dtos;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import vn.futurix.gold.features.auth.entities.Account;
import vn.futurix.gold.features.auth.enums.AccountStatus;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Tài khoản dưới dạng Spring Security hiểu được (dùng khi đối chiếu mật khẩu). */
public record AccountPrincipal(
        Long id,
        UUID uuid,
        String username,
        String passwordHash,
        AccountStatus status
) implements UserDetails {

    public static AccountPrincipal of(Account account) {
        return new AccountPrincipal(account.getId(), account.getUuid(), account.getUsername(),
                account.getPassword(), account.getStatus());
    }

    @Override
    public String getUsername() {
        return username;
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    /** Chưa có bảng vai trò / quyền: thêm khi có module phân quyền. */
    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of();
    }

    @Override
    public boolean isAccountNonLocked() {
        return status != AccountStatus.LOCKED;
    }

    @Override
    public boolean isEnabled() {
        return status != AccountStatus.DISABLED;
    }

    /** Không in chuỗi băm ra log. */
    @Override
    public String toString() {
        return "AccountPrincipal[id=" + id + ", uuid=" + uuid + ", username=" + username + ", status=" + status + "]";
    }
}
