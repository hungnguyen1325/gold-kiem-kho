package vn.futurix.gold.features.auth.services;

import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;
import vn.futurix.gold.features.auth.repositories.AccountRepository;

import java.util.UUID;

/**
 * Tài khoản của request hiện tại, dùng cho các cột kiểm vết created_by / updated_by / deleted_by.
 * JWT chỉ mang uuid (sub), nên tra id nội bộ từ auth.accounts.
 */
@Service
@RequiredArgsConstructor
public class CurrentAccountService {

    private final AccountRepository accountRepository;

    public Long currentAccountId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (!(auth instanceof JwtAuthenticationToken jwtAuth)) {
            throw new InvalidBearerTokenException("Chưa đăng nhập");
        }
        UUID uuid;
        try {
            uuid = UUID.fromString(jwtAuth.getToken().getSubject());
        } catch (IllegalArgumentException | NullPointerException ex) {
            throw new InvalidBearerTokenException("Token không hợp lệ");
        }
        return accountRepository.findByUuidAndDeletedAtIsNull(uuid)
                .orElseThrow(() -> new InvalidBearerTokenException("Tài khoản không còn tồn tại"))
                .getId();
    }
}
