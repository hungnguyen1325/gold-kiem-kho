package vn.futurix.gold.features.sales.dtos;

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

/** Lập / sửa hóa đơn mua bán. Tiền hàng, phải thu, tiền mặt do server tính lại từ các dòng. */
public record SalesInvoiceRequest(
        @NotNull(message = "Vui lòng chọn chi nhánh")
        UUID branchId,
        java.time.LocalTime transactionTime,
        UUID employeeId,
        /** Bỏ trống = hôm nay. */
        @PastOrPresent(message = "Ngày hóa đơn không được sau hôm nay")
        LocalDate invoiceDate,
        /** Khách hàng (cùng chi nhánh); null = khách lẻ. */
        UUID customerId,
        @Size(max = 255, message = "Tên khách tối đa 255 ký tự")
        String customerName,
        @Size(max = 20, message = "Số điện thoại tối đa 20 ký tự")
        String customerPhone,
        @Size(max = 255, message = "Tên nhân viên tối đa 255 ký tự")
        String staffName,
        /** Hình thức bán (định khoản tự động); bỏ trống = BTS (bán trả sau). */
        UUID saleRuleId,
        /** Hình thức mua (định khoản tự động); bỏ trống = MTS (mua trả sau). */
        UUID buyRuleId,
        UUID sellWarehouseId,
        UUID buyWarehouseId,
        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note,
        /** Hình thức thanh toán của phần chuyển khoản (tài khoản ngân hàng); bắt buộc khi có chuyển khoản. */
        UUID transferMethodId,
        /** Chiết khấu (đồng), không vượt tiền bán. */
        @PositiveOrZero(message = "Chiết khấu không được âm") @Digits(integer = 18, fraction = 6, message = "Chiết khấu không hợp lệ")
        BigDecimal discountAmount,
        /** Trừ hao (đồng), không vượt tiền mua vào. */
        @PositiveOrZero(message = "Trừ hao không được âm") @Digits(integer = 18, fraction = 6, message = "Trừ hao không hợp lệ")
        BigDecimal wastageAmount,
        /** Phần chuyển khoản, không vượt số phải thu / phải trả; còn lại là tiền mặt. */
        @PositiveOrZero(message = "Tiền chuyển khoản không được âm") @Digits(integer = 18, fraction = 6, message = "Tiền chuyển khoản không hợp lệ")
        BigDecimal transferAmount,
        @NotEmpty(message = "Hóa đơn chưa có dòng hàng nào")
        @Size(max = 500, message = "Một hóa đơn tối đa 500 dòng")
        List<@Valid SalesInvoiceLineRequest> lines
) {
}
