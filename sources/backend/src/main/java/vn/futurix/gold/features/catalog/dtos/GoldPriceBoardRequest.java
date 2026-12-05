package vn.futurix.gold.features.catalog.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** Cập nhật bảng giá: một dòng giá mới cho mỗi tuổi vàng trong danh sách, cùng thời điểm hiệu lực. */
public record GoldPriceBoardRequest(
        /** Bỏ trống = hiệu lực ngay. */
        OffsetDateTime effectiveAt,

        @NotEmpty(message = "Chưa có tuổi vàng nào để cập nhật giá")
        List<@Valid Item> items
) {
    public record Item(
            @NotNull(message = "Thiếu tuổi vàng")
            UUID goldTypeId,

            @NotNull(message = "Vui lòng nhập giá mua lẻ")
            @PositiveOrZero(message = "Giá không được âm")
            @Digits(integer = 16, fraction = 2, message = "Giá không hợp lệ")
            BigDecimal retailBuyPrice,

            @NotNull(message = "Vui lòng nhập giá bán lẻ")
            @PositiveOrZero(message = "Giá không được âm")
            @Digits(integer = 16, fraction = 2, message = "Giá không hợp lệ")
            BigDecimal retailSellPrice,

            @NotNull(message = "Vui lòng nhập giá mua sỉ")
            @PositiveOrZero(message = "Giá không được âm")
            @Digits(integer = 16, fraction = 2, message = "Giá không hợp lệ")
            BigDecimal wholesaleBuyPrice,

            @NotNull(message = "Vui lòng nhập giá bán sỉ")
            @PositiveOrZero(message = "Giá không được âm")
            @Digits(integer = 16, fraction = 2, message = "Giá không hợp lệ")
            BigDecimal wholesaleSellPrice
    ) {
    }
}
