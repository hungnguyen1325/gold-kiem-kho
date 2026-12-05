package vn.futurix.gold.features.partner.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.partner.dtos.PartnerGroupRequest;
import vn.futurix.gold.features.partner.dtos.PartnerGroupResponse;
import vn.futurix.gold.features.partner.services.SupplierGroupService;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Nhóm nhà cung cấp (dùng chung mọi chi nhánh): /api/supplier-groups/**. {id} là uuid. */
@RestController
@RequestMapping("/supplier-groups")
@RequiredArgsConstructor
public class SupplierGroupController {

    private final SupplierGroupService supplierGroupService;

    @GetMapping
    public ResponseEntity<Success<List<PartnerGroupResponse>>> list() {
        return ResponseEntity.ok(Success.of(supplierGroupService.list()));
    }

    @PostMapping
    public ResponseEntity<Success<PartnerGroupResponse>> create(@Valid @RequestBody PartnerGroupRequest request) {
        PartnerGroupResponse created = supplierGroupService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm nhóm nhà cung cấp", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<PartnerGroupResponse>> update(@PathVariable UUID id, @Valid @RequestBody PartnerGroupRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật nhóm nhà cung cấp", supplierGroupService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        supplierGroupService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa nhóm nhà cung cấp", null));
    }
}
