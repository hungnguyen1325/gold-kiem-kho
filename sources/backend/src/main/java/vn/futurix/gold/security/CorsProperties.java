package vn.futurix.gold.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.convert.DurationUnit;

import java.time.Duration;
import java.time.temporal.ChronoUnit;
import java.util.List;

/** Cấu hình app.cors.* trong application.yaml. */
@ConfigurationProperties("app.cors")
public record CorsProperties(
        List<String> allowedOrigins,
        List<String> allowedMethods,
        List<String> allowedHeaders,
        @DurationUnit(ChronoUnit.SECONDS) Duration maxAge
) {
}
