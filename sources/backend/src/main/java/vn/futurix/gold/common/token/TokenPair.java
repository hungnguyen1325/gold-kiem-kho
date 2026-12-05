package vn.futurix.gold.common.token;

/** Cặp token trả cho client; thời hạn tính bằng giây. */
public record TokenPair(
        String accessToken,
        String refreshToken,
        String tokenType,
        long expiresIn,
        long refreshExpiresIn
) {
}
