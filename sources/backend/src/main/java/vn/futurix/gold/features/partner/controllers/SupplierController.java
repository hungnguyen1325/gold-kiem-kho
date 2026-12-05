package vn.futurix.gold.features.partner.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.partner.dtos.SupplierRequest;
import vn.futurix.gold.features.partner.dtos.SupplierResponse;
import vn.futurix.gold.features.partner.services.SupplierService;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Nhà cung cấp: /api/suppliers/** (cần đăng nhập). {id} là uuid. */
@RestController
@RequestMapping("/suppliers")
@RequiredArgsConstructor
public class SupplierController {

    private final SupplierService supplierService;

    /** Danh sách, lọc theo chi nhánh (uuid, bỏ trống = mọi chi nhánh) và từ khóa. */
    @GetMapping
    public ResponseEntity<Success<List<SupplierResponse>>> search(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(Success.of(supplierService.search(branchId, keyword)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Success<SupplierResponse>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(supplierService.get(id)));
    }

    @PostMapping
    public ResponseEntity<Success<SupplierResponse>> create(@Valid @RequestBody SupplierRequest request) {
        SupplierResponse created = supplierService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm nhà cung cấp", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<SupplierResponse>> update(@PathVariable UUID id, @Valid @RequestBody SupplierRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật nhà cung cấp", supplierService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        supplierService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa nhà cung cấp", null));
    }
}
