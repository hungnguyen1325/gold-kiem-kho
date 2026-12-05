package vn.futurix.gold.common.token;

/**
 * Tên claim riêng của hệ thống trong JWT (ngoài các claim chuẩn iss, sub, iat, exp, jti).
 * sub = uuid tài khoản (auth.accounts.uuid), không bao giờ đưa id nội bộ ra ngoài.
 */
public final class JwtClaim {

    /** Loại token: {@link #ACCESS} hoặc {@link #REFRESH}. */
    public static final String TOKEN_TYPE = "token_type";
    public static final String USERNAME = "username";

    public static final String ACCESS = "access";
    public static final String REFRESH = "refresh";

    private JwtClaim() {
    }
}
