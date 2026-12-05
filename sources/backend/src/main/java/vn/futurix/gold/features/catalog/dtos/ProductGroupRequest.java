package vn.futurix.gold.features.catalog.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import vn.futurix.gold.features.catalog.enums.PricingMethod;

import java.util.UUID;

/** Tạo / sửa nhóm hàng (dùng chung). Sửa với parentId khác = chuyển nhóm; mã không đổi được sau khi lưu. */
public record ProductGroupRequest(
        /** uuid nhóm cha; bỏ trống = nhóm gốc. */
        UUID parentId,

        @NotBlank(message = "Vui lòng nhập mã nhóm")
        @Size(max = 50, message = "Mã nhóm tối đa 50 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]+$", message = "Mã chỉ gồm chữ không dấu, số và các ký tự _ . -")
        String code,

        @NotBlank(message = "Vui lòng nhập tên nhóm")
        @Size(max = 255, message = "Tên nhóm tối đa 255 ký tự")
        String name,

        /** Đầu mã cho hàng mới: 'NU18' -> NU18-00521. */
        @Size(max = 20, message = "Đầu mã tối đa 20 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]*$", message = "Đầu mã chỉ gồm chữ không dấu, số và các ký tự _ . -")
        String productCodePrefix,

        /** Bỏ trống = GOLD_WEIGHT. */
        PricingMethod pricingMethod,

        /** uuid tuổi vàng gợi ý khi thêm hàng vào nhóm. */
        UUID defaultGoldTypeId,

        @Size(max = 500, message = "Mô tả tối đa 500 ký tự")
        String description
) {
}
