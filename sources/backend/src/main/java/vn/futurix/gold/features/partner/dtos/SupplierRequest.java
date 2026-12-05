package vn.futurix.gold.features.partner.dtos;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** Tạo / sửa nhà cung cấp. Chi nhánh và mã không đổi được sau khi lưu (sửa phải gửi lại đúng giá trị cũ). */
public record SupplierRequest(
        @NotNull(message = "Vui lòng chọn chi nhánh")
        UUID branchId,

        /** Nhóm nhà cung cấp (dùng chung); bỏ trống = chưa phân nhóm. */
        UUID groupId,

        @NotBlank(message = "Vui lòng nhập mã nhà cung cấp")
        @Size(max = 50, message = "Mã nhà cung cấp tối đa 50 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]+$", message = "Mã chỉ gồm chữ không dấu, số và các ký tự _ . -")
        String code,

        @NotBlank(message = "Vui lòng nhập tên nhà cung cấp")
        @Size(max = 255, message = "Tên tối đa 255 ký tự")
        String name,

        @Size(max = 255, message = "Người liên hệ tối đa 255 ký tự")
        String contactPerson,

        @Size(max = 20, message = "Số điện thoại tối đa 20 ký tự")
        @Pattern(regexp = "^[0-9+ .()-]*$", message = "Số điện thoại không hợp lệ")
        String phone,

        @Size(max = 255, message = "Email tối đa 255 ký tự")
        @Email(message = "Email không hợp lệ")
        String email,

        @Size(max = 500, message = "Địa chỉ tối đa 500 ký tự")
        String address,

        @Size(max = 20, message = "Mã số thuế tối đa 20 ký tự")
        String taxCode,

        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note,

        /** Bỏ trống: thêm mới thì đang giao dịch, sửa thì giữ nguyên. */
        Boolean active
) {
}
