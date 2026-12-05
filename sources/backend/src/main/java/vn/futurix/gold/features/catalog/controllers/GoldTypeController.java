package vn.futurix.gold.features.catalog.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.catalog.dtos.GoldTypeRequest;
import vn.futurix.gold.features.catalog.dtos.GoldTypeResponse;
import vn.futurix.gold.features.catalog.services.GoldTypeService;
import vn.futurix.gold.features.catalog.dtos.GoldPriceBoardRequest;
import vn.futurix.gold.features.catalog.dtos.GoldPriceResponse;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Tuổi vàng và bảng giá: /api/gold-types/** (cần đăng nhập). {id} là uuid. */
@RestController
@RequestMapping("/gold-types")
@RequiredArgsConstructor
public class GoldTypeController {

    private final GoldTypeService goldTypeService;

    @GetMapping
    public ResponseEntity<Success<List<GoldTypeResponse>>> list() {
        return ResponseEntity.ok(Success.of(goldTypeService.list()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Success<GoldTypeResponse>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(goldTypeService.get(id)));
    }

    @PostMapping
    public ResponseEntity<Success<GoldTypeResponse>> create(@Valid @RequestBody GoldTypeRequest request) {
        GoldTypeResponse created = goldTypeService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm tuổi vàng", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<GoldTypeResponse>> update(@PathVariable UUID id, @Valid @RequestBody GoldTypeRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật tuổi vàng", goldTypeService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        goldTypeService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa tuổi vàng", null));
    }

    /** Lịch sử giá của một tuổi vàng, mới nhất trước. */
    @GetMapping("/{id}/prices")
    public ResponseEntity<Success<List<GoldPriceResponse>>> history(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(goldTypeService.history(id)));
    }

    /** Cập nhật bảng giá: thêm dòng giá mới cho các tuổi vàng; trả lại danh sách tuổi vàng kèm giá hiện tại. */
    @PostMapping("/prices")
    public ResponseEntity<Success<List<GoldTypeResponse>>> updatePrices(@Valid @RequestBody GoldPriceBoardRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật bảng giá", goldTypeService.updatePrices(request)));
    }
}
