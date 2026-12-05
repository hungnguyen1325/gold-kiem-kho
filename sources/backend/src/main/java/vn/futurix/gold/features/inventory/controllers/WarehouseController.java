package vn.futurix.gold.features.inventory.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.inventory.dtos.WarehouseRequest;
import vn.futurix.gold.features.inventory.dtos.WarehouseResponse;
import vn.futurix.gold.features.inventory.services.WarehouseService;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Kho, quầy: /api/warehouses/** (cần đăng nhập). {id} là uuid của kho. */
@RestController
@RequestMapping("/warehouses")
@RequiredArgsConstructor
public class WarehouseController {

    private final WarehouseService warehouseService;

    /** Danh sách, lọc theo chi nhánh (uuid), từ khóa (mã / tên) và trạng thái hoạt động. */
    @GetMapping
    public ResponseEntity<Success<List<WarehouseResponse>>> search(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Boolean active) {
        return ResponseEntity.ok(Success.of(warehouseService.search(branchId, keyword, active)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Success<WarehouseResponse>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(warehouseService.get(id)));
    }

    @PostMapping
    public ResponseEntity<Success<WarehouseResponse>> create(@Valid @RequestBody WarehouseRequest request) {
        WarehouseResponse created = warehouseService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm kho", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<WarehouseResponse>> update(@PathVariable UUID id, @Valid @RequestBody WarehouseRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật kho", warehouseService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        warehouseService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa kho", null));
    }
}
