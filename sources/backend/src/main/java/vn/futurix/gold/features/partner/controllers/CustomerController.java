package vn.futurix.gold.features.partner.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.partner.dtos.CustomerRequest;
import vn.futurix.gold.features.partner.dtos.CustomerResponse;
import vn.futurix.gold.features.partner.services.CustomerService;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Khách hàng: /api/customers/** (cần đăng nhập). {id} là uuid. */
@RestController
@RequestMapping("/customers")
@RequiredArgsConstructor
public class CustomerController {

    private final CustomerService customerService;

    /** Danh sách, lọc theo chi nhánh (uuid, bỏ trống = mọi chi nhánh) và từ khóa. */
    @GetMapping
    public ResponseEntity<Success<List<CustomerResponse>>> search(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(Success.of(customerService.search(branchId, keyword)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Success<CustomerResponse>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(customerService.get(id)));
    }

    @PostMapping
    public ResponseEntity<Success<CustomerResponse>> create(@Valid @RequestBody CustomerRequest request) {
        CustomerResponse created = customerService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm khách hàng", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<CustomerResponse>> update(@PathVariable UUID id, @Valid @RequestBody CustomerRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật khách hàng", customerService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        customerService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa khách hàng", null));
    }
}
