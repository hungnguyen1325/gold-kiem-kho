package vn.futurix.gold.features.partner.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.partner.dtos.PartnerGroupRequest;
import vn.futurix.gold.features.partner.dtos.PartnerGroupResponse;
import vn.futurix.gold.features.partner.services.CustomerGroupService;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Nhóm khách hàng (dùng chung mọi chi nhánh): /api/customer-groups/**. {id} là uuid. */
@RestController
@RequestMapping("/customer-groups")
@RequiredArgsConstructor
public class CustomerGroupController {

    private final CustomerGroupService customerGroupService;

    @GetMapping
    public ResponseEntity<Success<List<PartnerGroupResponse>>> list() {
        return ResponseEntity.ok(Success.of(customerGroupService.list()));
    }

    @PostMapping
    public ResponseEntity<Success<PartnerGroupResponse>> create(@Valid @RequestBody PartnerGroupRequest request) {
        PartnerGroupResponse created = customerGroupService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm nhóm khách hàng", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<PartnerGroupResponse>> update(@PathVariable UUID id, @Valid @RequestBody PartnerGroupRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật nhóm khách hàng", customerGroupService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        customerGroupService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa nhóm khách hàng", null));
    }
}
