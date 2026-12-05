package vn.futurix.gold.features.employee.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.employee.dtos.ChangePasswordRequest;
import vn.futurix.gold.features.employee.dtos.EmployeeResponse;
import vn.futurix.gold.features.employee.dtos.ProfileRequest;
import vn.futurix.gold.features.employee.services.EmployeeService;

/** Thông tin cá nhân của người đang đăng nhập: /api/profile/**. */
@RestController
@RequestMapping("/profile")
@RequiredArgsConstructor
public class ProfileController {

    private final EmployeeService employeeService;

    @GetMapping
    public ResponseEntity<Success<EmployeeResponse>> get() {
        return ResponseEntity.ok(Success.of(employeeService.myProfile()));
    }

    @PutMapping
    public ResponseEntity<Success<EmployeeResponse>> update(@Valid @RequestBody ProfileRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật thông tin cá nhân", employeeService.updateMyProfile(request)));
    }

    @PutMapping("/password")
    public ResponseEntity<Success<Void>> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        employeeService.changeMyPassword(request.currentPassword(), request.newPassword());
        return ResponseEntity.ok(Success.of("Đã đổi mật khẩu", null));
    }
}
