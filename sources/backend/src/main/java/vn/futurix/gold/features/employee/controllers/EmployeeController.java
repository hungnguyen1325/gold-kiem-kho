package vn.futurix.gold.features.employee.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.employee.dtos.EmployeeRequest;
import vn.futurix.gold.features.employee.dtos.EmployeeResponse;
import vn.futurix.gold.features.employee.dtos.PasswordRequest;
import vn.futurix.gold.features.employee.services.EmployeeService;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Nhân viên (tài khoản đăng nhập): /api/employees/**. {id} là uuid tài khoản. */
@RestController
@RequestMapping("/employees")
@RequiredArgsConstructor
public class EmployeeController {

    private final EmployeeService employeeService;

    @GetMapping
    public ResponseEntity<Success<List<EmployeeResponse>>> list() {
        return ResponseEntity.ok(Success.of(employeeService.list()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Success<EmployeeResponse>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(employeeService.get(id)));
    }

    @PostMapping
    public ResponseEntity<Success<EmployeeResponse>> create(@Valid @RequestBody EmployeeRequest request) {
        EmployeeResponse created = employeeService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm nhân viên", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<EmployeeResponse>> update(@PathVariable UUID id, @Valid @RequestBody EmployeeRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật nhân viên", employeeService.update(id, request)));
    }

    @PutMapping("/{id}/password")
    public ResponseEntity<Success<Void>> resetPassword(@PathVariable UUID id, @Valid @RequestBody PasswordRequest request) {
        employeeService.resetPassword(id, request.password());
        return ResponseEntity.ok(Success.of("Đã đặt lại mật khẩu", null));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        employeeService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa nhân viên", null));
    }
}
