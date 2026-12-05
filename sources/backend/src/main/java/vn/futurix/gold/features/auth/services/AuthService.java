package vn.futurix.gold.features.auth.services;

import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AccountStatusUserDetailsChecker;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.features.auth.dtos.AccountInfo;
import vn.futurix.gold.features.auth.dtos.AuthResponse;
import vn.futurix.gold.features.auth.dtos.LoginRequest;
import vn.futurix.gold.features.auth.entities.Account;
import vn.futurix.gold.features.auth.entities.AccountProfile;
import vn.futurix.gold.features.auth.repositories.AccountProfileRepository;
import vn.futurix.gold.features.auth.repositories.AccountRepository;
import vn.futurix.gold.features.auth.dtos.AccountPrincipal;
import vn.futurix.gold.common.token.JwtService;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final AccountRepository accountRepository;
    private final AccountProfileRepository profileRepository;
    private final JwtService jwtService;
    private final AccountStatusUserDetailsChecker statusChecker = new AccountStatusUserDetailsChecker();

    /**
     * Đối chiếu tên đăng nhập + mật khẩu bằng Spring Security (SecurityConfig#authenticationManager).
     * Sai -> BadCredentialsException; đúng nhưng tài khoản khóa / vô hiệu -> LockedException / DisabledException.
     */
    @Transactional
    public AuthResponse login(LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(request.username().trim(), request.password()));
        AccountPrincipal principal = (AccountPrincipal) authentication.getPrincipal();

        accountRepository.updateLastLoginAt(principal.id());
        return issueTokens(principal);
    }

    /** Đổi refresh token còn hạn lấy cặp token mới; tài khoản phải còn tồn tại và đang hoạt động. */
    @Transactional(readOnly = true)
    public AuthResponse refresh(String refreshToken) {
        Jwt jwt = jwtService.decodeRefreshToken(refreshToken);
        AccountPrincipal principal = AccountPrincipal.of(findAccount(jwt.getSubject()));
        statusChecker.check(principal);
        return issueTokens(principal);
    }

    /** Tài khoản của access token đang dùng. */
    @Transactional(readOnly = true)
    public AccountInfo currentAccount(Jwt jwt) {
        Account account = findAccount(jwt.getSubject());
        statusChecker.check(AccountPrincipal.of(account));
        return toInfo(account.getId(), account.getUuid(), account.getUsername());
    }

    private AuthResponse issueTokens(AccountPrincipal principal) {
        return AuthResponse.of(
                jwtService.issue(principal.uuid(), principal.username()),
                toInfo(principal.id(), principal.uuid(), principal.username()));
    }

    private Account findAccount(String subject) {
        UUID uuid;
        try {
            uuid = UUID.fromString(subject);
        } catch (IllegalArgumentException | NullPointerException ex) {
            throw new InvalidBearerTokenException("Token không hợp lệ");
        }
        return accountRepository.findByUuidAndDeletedAtIsNull(uuid)
                .orElseThrow(() -> new InvalidBearerTokenException("Tài khoản không còn tồn tại"));
    }

    private AccountInfo toInfo(Long id, UUID uuid, String username) {
        AccountProfile profile = profileRepository.findById(id).orElse(null);
        return new AccountInfo(
                uuid,
                username,
                profile == null ? null : profile.getFullName(),
                profile == null ? null : profile.getEmail(),
                profile == null ? null : profile.getPhone());
    }
}
