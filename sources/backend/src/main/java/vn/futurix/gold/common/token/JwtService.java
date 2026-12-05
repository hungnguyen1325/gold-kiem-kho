package vn.futurix.gold.common.token;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** Phát hành access / refresh token và kiểm refresh token. */
@Service
public class JwtService {

    private static final String BEARER = "Bearer";

    private final JwtEncoder encoder;
    private final JwtDecoder refreshDecoder;
    private final JwtConfig.Properties properties;

    public JwtService(JwtEncoder encoder, SecretKey jwtSecretKey, JwtConfig.Properties properties) {
        this.encoder = encoder;
        this.properties = properties;
        this.refreshDecoder = JwtConfig.decoder(jwtSecretKey, properties.issuer(), JwtClaim.REFRESH);
    }

    public TokenPair issue(UUID accountUuid, String username) {
        Instant now = Instant.now();
        return new TokenPair(
                encode(accountUuid, username, JwtClaim.ACCESS, now, properties.accessExpiration()),
                encode(accountUuid, username, JwtClaim.REFRESH, now, properties.refreshExpiration()),
                BEARER,
                properties.accessExpiration().toSeconds(),
                properties.refreshExpiration().toSeconds()
        );
    }

    /** Giải mã refresh token; sai chữ ký / hết hạn / không phải refresh token -> InvalidBearerTokenException. */
    public Jwt decodeRefreshToken(String token) {
        try {
            return refreshDecoder.decode(token);
        } catch (JwtException ex) {
            throw new InvalidBearerTokenException("Refresh token không hợp lệ hoặc đã hết hạn", ex);
        }
    }

    private String encode(UUID accountUuid, String username, String type, Instant now, Duration ttl) {
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(properties.issuer())
                .subject(accountUuid.toString())
                .id(UUID.randomUUID().toString())
                .issuedAt(now)
                .expiresAt(now.plus(ttl))
                .claim(JwtClaim.USERNAME, username)
                .claim(JwtClaim.TOKEN_TYPE, type)
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
