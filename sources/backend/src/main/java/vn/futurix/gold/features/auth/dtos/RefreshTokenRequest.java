package vn.futurix.gold.features.auth.dtos;

import jakarta.validation.constraints.NotBlank;

public record RefreshTokenRequest(
        @NotBlank(message = "Thiếu refresh token")
        String refreshToken
) {
}
