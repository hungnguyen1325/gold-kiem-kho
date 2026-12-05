
package vn.futurix.gold.common.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.Builder;
import lombok.Getter;

import java.net.URI;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Map;

@Getter
@Builder
@JsonPropertyOrder({ "type", "title", "status", "detail", "instance", "errors", "timestamp" })
public class Failure {

    private URI type;
    private String title;
    private int status;
    private String detail;
    private URI instance;
    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    private Map<String, String> errors;
    private OffsetDateTime timestamp;

    public static Failure of( URI type, String title, int status, String detail, URI instance ) {
        return of(type, title, status, detail, instance, null);
    }

    public static Failure of( URI type, String title, int status, String detail, URI instance, Map<String, String> errors ) {
        return Failure.builder()
                .type(type)
                .title(title)
                .status(status)
                .detail(detail)
                .instance(instance)
                .errors(errors)
                .timestamp(OffsetDateTime.now(ZoneOffset.UTC))
                .build();
    }
}
