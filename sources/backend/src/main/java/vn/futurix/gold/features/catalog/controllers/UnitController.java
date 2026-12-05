package vn.futurix.gold.features.catalog.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.catalog.dtos.UnitRequest;
import vn.futurix.gold.features.catalog.dtos.UnitResponse;
import vn.futurix.gold.features.catalog.services.UnitService;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Đơn vị tính: /api/units/** (cần đăng nhập). {id} là uuid. */
@RestController
@RequestMapping("/units")
@RequiredArgsConstructor
public class UnitController {

    private final UnitService unitService;

    @GetMapping
    public ResponseEntity<Success<List<UnitResponse>>> list() {
        return ResponseEntity.ok(Success.of(unitService.list()));
    }

    @PostMapping
    public ResponseEntity<Success<UnitResponse>> create(@Valid @RequestBody UnitRequest request) {
        UnitResponse created = unitService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm đơn vị tính", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<UnitResponse>> update(@PathVariable UUID id, @Valid @RequestBody UnitRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật đơn vị tính", unitService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        unitService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa đơn vị tính", null));
    }
}
