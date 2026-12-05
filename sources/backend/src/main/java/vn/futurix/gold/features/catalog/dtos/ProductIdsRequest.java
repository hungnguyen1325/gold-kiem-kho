package vn.futurix.gold.features.catalog.dtos;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

/** Danh sách hàng cho thao tác hàng loạt (vd. đánh dấu đã in tem). */
public record ProductIdsRequest(
        @NotEmpty(message = "Chưa chọn hàng")
        List<@NotNull UUID> productIds
) {
}
