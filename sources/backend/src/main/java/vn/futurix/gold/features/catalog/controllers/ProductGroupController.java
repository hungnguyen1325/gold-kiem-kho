package vn.futurix.gold.features.catalog.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.catalog.dtos.ProductGroupRequest;
import vn.futurix.gold.features.catalog.dtos.ProductGroupResponse;
import vn.futurix.gold.features.catalog.services.ProductGroupService;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Nhóm hàng (dùng chung cho mọi chi nhánh): /api/product-groups/** (cần đăng nhập). {id} là uuid. */
@RestController
@RequestMapping("/product-groups")
@RequiredArgsConstructor
public class ProductGroupController {

    private final ProductGroupService groupService;

    @GetMapping
    public ResponseEntity<Success<List<ProductGroupResponse>>> list() {
        return ResponseEntity.ok(Success.of(groupService.list()));
    }

    @PostMapping
    public ResponseEntity<Success<ProductGroupResponse>> create(@Valid @RequestBody ProductGroupRequest request) {
        ProductGroupResponse created = groupService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm nhóm hàng", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<ProductGroupResponse>> update(@PathVariable UUID id, @Valid @RequestBody ProductGroupRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật nhóm hàng", groupService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        groupService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa nhóm hàng", null));
    }
}
