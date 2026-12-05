package vn.futurix.gold.features.catalog.dtos;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

/** Nhập kho: đưa các hàng chưa nhập kho vào một kho (cùng chi nhánh), kèm nhà cung cấp nếu có. */
public record ProductReceiveRequest(
        @NotEmpty(message = "Chưa chọn hàng để nhập kho")
        List<@NotNull UUID> productIds,

        @NotNull(message = "Vui lòng chọn kho nhập")
        UUID warehouseId,

        /** Bỏ trống = giữ nhà cung cấp đang có của từng hàng. */
        UUID supplierId
) {
}
