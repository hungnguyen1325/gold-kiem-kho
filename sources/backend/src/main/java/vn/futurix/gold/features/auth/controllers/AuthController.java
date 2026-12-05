package vn.futurix.gold.features.auth.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.futurix.gold.features.auth.dtos.AccountInfo;
import vn.futurix.gold.features.auth.dtos.AuthResponse;
import vn.futurix.gold.features.auth.dtos.LoginRequest;
import vn.futurix.gold.features.auth.dtos.RefreshTokenRequest;
import vn.futurix.gold.features.auth.services.AuthService;
import vn.futurix.gold.common.response.Success;

/** API đăng nhập: /api/auth/** (context-path /api). */
@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    /** Response chứa token: không cho trình duyệt / proxy lưu cache. */
    @PostMapping("/login")
    public ResponseEntity<Success<AuthResponse>> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(Success.of("Đăng nhập thành công", authService.login(request)));
    }

    @PostMapping("/refresh")
    public ResponseEntity<Success<AuthResponse>> refresh(@Valid @RequestBody RefreshTokenRequest request) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(Success.of("Làm mới phiên đăng nhập thành công", authService.refresh(request.refreshToken())));
    }

    @GetMapping("/me")
    public ResponseEntity<Success<AccountInfo>> me(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(Success.of(authService.currentAccount(jwt)));
    }
}
