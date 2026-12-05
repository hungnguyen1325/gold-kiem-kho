package vn.futurix.gold.features.sales.dtos;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import vn.futurix.gold.features.sales.enums.InvoiceLineKind;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Một dòng hóa đơn. Dòng SELL bắt buộc productId (món có tem): mã, tên, tuổi vàng, trọng lượng lấy theo món,
 * chỉ đơn giá / tiền công / tiền đá lấy theo dòng. Dòng BUY (mua vào) lấy mọi giá trị theo dòng.
 */
public record SalesInvoiceLineRequest(
        @NotNull(message = "Dòng hóa đơn thiếu chiều mua / bán")
        InvoiceLineKind kind,
        UUID productId,
        @Size(max = 50, message = "Mã hàng tối đa 50 ký tự")
        String code,
        @Size(max = 50, message = "Mã phụ tối đa 50 ký tự")
        String subCode,
        @Size(max = 255, message = "Tên hàng tối đa 255 ký tự")
        String name,
        @Size(max = 50, message = "Tuổi vàng tối đa 50 ký tự")
        String goldTypeCode,
        @Min(value = 1, message = "Số lượng phải từ 1")
        Integer qty,
        @PositiveOrZero(message = "Trọng lượng không được âm") @Digits(integer = 14, fraction = 4, message = "Trọng lượng không hợp lệ")
        BigDecimal totalWeight,
        @PositiveOrZero(message = "Trọng lượng đá không được âm") @Digits(integer = 14, fraction = 4, message = "Trọng lượng đá không hợp lệ")
        BigDecimal stoneWeight,
        @PositiveOrZero(message = "Đơn giá không được âm") @Digits(integer = 16, fraction = 2, message = "Đơn giá không hợp lệ")
        BigDecimal price,
        @PositiveOrZero(message = "Tiền công không được âm") @Digits(integer = 16, fraction = 2, message = "Tiền công không hợp lệ")
        BigDecimal laborFee,
        @PositiveOrZero(message = "Tiền đá không được âm") @Digits(integer = 16, fraction = 2, message = "Tiền đá không hợp lệ")
        BigDecimal stoneFee,
        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note
) {
}
