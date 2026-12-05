package vn.futurix.gold.features.finance.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** Thêm / sửa tài khoản kế toán. Số hiệu không đổi sau khi lưu. Bỏ trống cờ = giữ nguyên (thêm mới: sổ cái / công nợ tắt, đang dùng). */
public record AccountRequest(
        @NotBlank(message = "Vui lòng nhập số hiệu tài khoản")
        @Size(max = 20, message = "Số hiệu tối đa 20 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]+$", message = "Số hiệu chỉ gồm chữ không dấu, số và _ . -")
        String code,
        @NotBlank(message = "Vui lòng nhập tên tài khoản")
        @Size(max = 300, message = "Tên tài khoản tối đa 300 ký tự")
        String name,
        UUID parentId,
        Boolean ledger,
        Boolean debt,
        Boolean active,
        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note
) {
}
