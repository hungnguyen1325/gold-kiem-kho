package vn.futurix.gold.common.response;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.Builder;
import lombok.Getter;

import java.time.OffsetDateTime;

@Getter
@Builder
@JsonPropertyOrder({"success", "msg", "data", "timestamp"})
public class Success<T> {

    private boolean success;
    private String msg;
    private T data;
    private OffsetDateTime timestamp;

    public static <T> Success<T> of(String msg, T data) {
        return Success.<T>builder()
                .success(true)
                .msg(msg)
                .data(data)
                .timestamp(OffsetDateTime.now())
                .build();
    }

    public static <T> Success<T> of(T data) {
        return of(null, data);
    }
}
