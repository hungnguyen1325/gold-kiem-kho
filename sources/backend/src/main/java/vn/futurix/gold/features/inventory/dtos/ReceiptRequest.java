package vn.futurix.gold.features.inventory.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Lập phiếu nhập: tạo các món hàng của phiếu và nhập thẳng vào kho. */
public record ReceiptRequest(
        @NotNull(message = "Vui lòng chọn chi nhánh")
        UUID branchId,
        java.time.LocalTime transactionTime,
        UUID employeeId,

        @NotNull(message = "Vui lòng chọn kho nhập")
        UUID warehouseId,

        /** Nhà cung cấp (cùng chi nhánh); ghi vào mọi món của phiếu. */
        UUID supplierId,

        /** Bỏ trống = hôm nay. */
        @PastOrPresent(message = "Ngày nhập không được sau hôm nay")
        LocalDate receiptDate,

        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note,

        @PositiveOrZero(message = "Tiền mặt không được âm") @Digits(integer = 18, fraction = 6, message = "Tiền mặt không hợp lệ")
        BigDecimal cashPaidCost,

        @PositiveOrZero(message = "Tiền chuyển khoản không được âm") @Digits(integer = 18, fraction = 6, message = "Tiền chuyển khoản không hợp lệ")
        BigDecimal transferPaidCost,

        @NotEmpty(message = "Phiếu nhập chưa có dòng hàng nào")
        @Size(max = 500, message = "Một phiếu tối đa 500 dòng")
        List<@Valid ReceiptLineRequest> lines
) {
}
