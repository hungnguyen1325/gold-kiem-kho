package vn.futurix.gold.features.finance.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** Thêm / sửa định khoản tự động. Mã không đổi sau khi lưu. useSell / useBuy: hiện ở ô hình thức bán / mua của hóa đơn. */
public record PostingRuleRequest(
        @NotBlank(message = "Vui lòng nhập mã định khoản")
        @Size(max = 20, message = "Mã tối đa 20 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]+$", message = "Mã chỉ gồm chữ không dấu, số và _ . -")
        String code,
        @NotBlank(message = "Vui lòng nhập tên định khoản")
        @Size(max = 300, message = "Tên tối đa 300 ký tự")
        String name,
        UUID accountId,
        Boolean useSell,
        Boolean useBuy,
        Boolean active,
        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note
) {
}
