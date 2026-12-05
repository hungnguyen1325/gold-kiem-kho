package vn.futurix.gold.features.auth.dtos;

import vn.futurix.gold.common.token.TokenPair;

public record AuthResponse(
        String accessToken,
        String refreshToken,
        String tokenType,
        long expiresIn,
        long refreshExpiresIn,
        AccountInfo account
) {
    public static AuthResponse of(TokenPair tokens, AccountInfo account) {
        return new AuthResponse(tokens.accessToken(), tokens.refreshToken(), tokens.tokenType(),
                tokens.expiresIn(), tokens.refreshExpiresIn(), account);
    }
}
