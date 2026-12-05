package vn.futurix.gold.common.token;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.convert.DurationUnit;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.temporal.ChronoUnit;

/**
 * Khóa ký và bộ mã hóa / giải mã JWT (HS256).
 * Bean {@link JwtDecoder} chỉ nhận access token: Spring Security dùng nó cho header Authorization: Bearer.
 */
@Configuration
@EnableConfigurationProperties(JwtConfig.Properties.class)
public class JwtConfig {

    private static final int MIN_SECRET_BYTES = 32; // HS256 cần khóa >= 256 bit

    /** Cấu hình app.jwt.* trong application.yaml; thời hạn tính bằng giây. */
    @ConfigurationProperties("app.jwt")
    public record Properties(
            String secret,
            String issuer,
            @DurationUnit(ChronoUnit.SECONDS) Duration accessExpiration,
            @DurationUnit(ChronoUnit.SECONDS) Duration refreshExpiration
    ) {
    }

    @Bean
    SecretKey jwtSecretKey(Properties properties) {
        if (properties.secret() == null || properties.secret().isBlank()) {
            throw new IllegalStateException("Thiếu JWT_SECRET");
        }
        byte[] bytes = properties.secret().getBytes(StandardCharsets.UTF_8);
        if (bytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException("JWT_SECRET phải dài tối thiểu " + MIN_SECRET_BYTES + " byte");
        }
        return new SecretKeySpec(bytes, "HmacSHA256");
    }

    @Bean
    JwtEncoder jwtEncoder(SecretKey jwtSecretKey) {
        return NimbusJwtEncoder.withSecretKey(jwtSecretKey).build();
    }

    @Bean
    JwtDecoder jwtDecoder(SecretKey jwtSecretKey, Properties properties) {
        return decoder(jwtSecretKey, properties.issuer(), JwtClaim.ACCESS);
    }

    /** Bộ giải mã kiểm chữ ký, hạn dùng, issuer và đúng loại token (access / refresh). */
    static NimbusJwtDecoder decoder(SecretKey key, String issuer, String tokenType) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(key)
                .macAlgorithm(MacAlgorithm.HS256)
                .build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(issuer),
                new JwtClaimValidator<String>(JwtClaim.TOKEN_TYPE, tokenType::equals)
        ));
        return decoder;
    }
}
