package vn.futurix.gold.features.partner.dtos;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import vn.futurix.gold.features.common.enums.Gender;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Tạo / sửa khách hàng. Chi nhánh và mã không đổi được sau khi lưu (sửa phải gửi lại đúng giá trị cũ).
 * Thêm mới bỏ trống mã = dùng số điện thoại làm mã.
 */
public record CustomerRequest(
        @NotNull(message = "Vui lòng chọn chi nhánh")
        UUID branchId,

        /** Nhóm khách hàng (dùng chung); bỏ trống = chưa phân nhóm. */
        UUID groupId,

        @Size(max = 50, message = "Mã khách tối đa 50 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_.-]*$", message = "Mã chỉ gồm chữ không dấu, số và các ký tự _ . -")
        String code,

        @NotBlank(message = "Vui lòng nhập họ tên khách hàng")
        @Size(max = 255, message = "Họ tên tối đa 255 ký tự")
        String fullName,

        @Size(max = 20, message = "Số điện thoại tối đa 20 ký tự")
        @Pattern(regexp = "^[0-9+ .()-]*$", message = "Số điện thoại không hợp lệ")
        String phone,

        @Size(max = 255, message = "Email tối đa 255 ký tự")
        @Email(message = "Email không hợp lệ")
        String email,

        Gender gender,

        @Past(message = "Ngày sinh phải trước hôm nay")
        LocalDate birthDate,

        @Size(max = 500, message = "Địa chỉ tối đa 500 ký tự")
        String address,

        @Size(max = 20, message = "Số căn cước tối đa 20 ký tự")
        @Pattern(regexp = "^[0-9A-Za-z]*$", message = "Số căn cước chỉ gồm chữ và số")
        String idCardNumber,

        @PastOrPresent(message = "Ngày cấp không được sau hôm nay")
        LocalDate idCardIssuedDate,

        @Size(max = 255, message = "Nơi cấp tối đa 255 ký tự")
        String idCardIssuedPlace,

        @Size(max = 20, message = "Mã số thuế tối đa 20 ký tự")
        String taxCode,

        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note,

        /** Bỏ trống: thêm mới thì đang giao dịch, sửa thì giữ nguyên. */
        Boolean active
) {
}
