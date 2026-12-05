package vn.futurix.gold.features.catalog.dtos;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

/**
 * Xin cấp trước mã hàng + mã vạch cho các món sắp thêm (vd. dòng của phiếu nhập chưa lưu).
 * `excludeCodes` / `excludeBarcodes`: mã đã dùng trên màn hình nhưng chưa lưu, không cấp trùng.
 */
public record ProductCodeRequest(
        @NotNull(message = "Vui lòng chọn chi nhánh")
        UUID branchId,

        @NotNull(message = "Vui lòng chọn nhóm hàng")
        UUID groupId,

        @Min(value = 1, message = "Số lượng phải từ 1 trở lên")
        @Max(value = 500, message = "Mỗi lần cấp tối đa 500 mã")
        int count,

        List<String> excludeCodes,

        List<String> excludeBarcodes
) {
}
