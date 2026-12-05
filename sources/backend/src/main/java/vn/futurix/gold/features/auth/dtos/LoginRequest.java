package vn.futurix.gold.features.auth.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank(message = "Vui lòng nhập tên đăng nhập")
        @Size(max = 100, message = "Tên đăng nhập tối đa 100 ký tự")
        String username,

        @NotBlank(message = "Vui lòng nhập mật khẩu")
        @Size(max = 72, message = "Mật khẩu tối đa 72 ký tự")   // giới hạn của bcrypt
        String password
) {
    /** Không in mật khẩu ra log. */
    @Override
    public String toString() {
        return "LoginRequest[username=" + username + "]";
    }
}
