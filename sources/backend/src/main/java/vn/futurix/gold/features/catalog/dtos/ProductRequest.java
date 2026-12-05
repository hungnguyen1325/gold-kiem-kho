package vn.futurix.gold.features.catalog.dtos;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Tạo / sửa hàng hóa. Chi nhánh và mã không đổi được sau khi lưu (sửa phải gửi lại đúng giá trị cũ).
 * Trạng thái và kho đổi qua nhập kho (POST /products/receive), không qua đây.
 * Tiền bỏ trống = 0; mã vạch bỏ trống = mã hàng.
 */
public record ProductRequest(
        @NotNull(message = "Vui lòng chọn chi nhánh")
        UUID branchId,

        @NotNull(message = "Vui lòng chọn nhóm hàng")
        UUID groupId,

        @NotNull(message = "Vui lòng chọn tuổi vàng")
        UUID goldTypeId,

        @NotNull(message = "Vui lòng chọn đơn vị tính")
        UUID unitId,

        /** Nhà cung cấp (cùng chi nhánh). */
        UUID supplierId,

        /** Thêm mới bỏ trống = tự tạo 10 ký tự: chữ cái đầu tên nhóm + năm tháng (yyMM) + ký tự ngẫu nhiên. */
        @Size(max = 50, message = "Mã hàng tối đa 50 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]*$", message = "Mã chỉ gồm chữ không dấu, số và các ký tự _ . -")
        String code,

        @Size(max = 50, message = "Mã phụ tối đa 50 ký tự")
        String subCode,

        /** Bỏ trống = tự tạo 5 ký tự (giữ mã vạch cũ khi sửa). */
        @Size(max = 100, message = "Mã vạch tối đa 100 ký tự")
        String barcode,

        @NotBlank(message = "Vui lòng nhập tên hàng")
        @Size(max = 255, message = "Tên hàng tối đa 255 ký tự")
        String name,

        @Size(max = 255, message = "Tên hóa đơn VAT tối đa 255 ký tự")
        String vatName,

        /** Tổng trọng lượng (chỉ). */
        @NotNull(message = "Vui lòng nhập trọng lượng")
        @PositiveOrZero(message = "Trọng lượng không được âm")
        @Digits(integer = 14, fraction = 4, message = "Trọng lượng không hợp lệ")
        BigDecimal totalWeight,

        @PositiveOrZero(message = "Trọng lượng đá không được âm")
        @Digits(integer = 14, fraction = 4, message = "Trọng lượng đá không hợp lệ")
        BigDecimal stoneWeight,

        @PositiveOrZero(message = "Tiền công không được âm") @Digits(integer = 16, fraction = 2, message = "Tiền công không hợp lệ")
        BigDecimal laborFee,

        @PositiveOrZero(message = "Tiền đá không được âm") @Digits(integer = 16, fraction = 2, message = "Tiền đá không hợp lệ")
        BigDecimal stoneFee,

        /** Giá bán; bỏ trống = chưa đặt giá. */
        @PositiveOrZero(message = "Giá bán không được âm") @Digits(integer = 16, fraction = 2, message = "Giá bán không hợp lệ")
        BigDecimal sellPrice,

        @PositiveOrZero(message = "Giá gốc không được âm") @Digits(integer = 16, fraction = 2, message = "Giá gốc không hợp lệ")
        BigDecimal purchasePrice,

        @PositiveOrZero(message = "Công gốc không được âm") @Digits(integer = 16, fraction = 2, message = "Công gốc không hợp lệ")
        BigDecimal costLaborFee,

        @PositiveOrZero(message = "Đá gốc không được âm") @Digits(integer = 16, fraction = 2, message = "Đá gốc không hợp lệ")
        BigDecimal costStoneFee,

        @PositiveOrZero(message = "Tiền vốn không được âm") @Digits(integer = 18, fraction = 6, message = "Tiền vốn không hợp lệ")
        BigDecimal capitalCost,

        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note
) {
}
