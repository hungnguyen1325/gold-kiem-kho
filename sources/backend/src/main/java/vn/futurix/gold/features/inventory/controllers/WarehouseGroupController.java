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
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.inventory.dtos.WarehouseGroupRequest;
import vn.futurix.gold.features.inventory.dtos.WarehouseGroupResponse;
import vn.futurix.gold.features.inventory.services.WarehouseGroupService;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Nhóm kho (dùng chung cho mọi chi nhánh): /api/warehouse-groups/** (cần đăng nhập). {id} là uuid của nhóm. */
@RestController
@RequestMapping("/warehouse-groups")
@RequiredArgsConstructor
public class WarehouseGroupController {

    private final WarehouseGroupService groupService;

    /** Mọi nhóm kho (dùng chung cho các chi nhánh), theo tên. */
    @GetMapping
    public ResponseEntity<Success<List<WarehouseGroupResponse>>> list() {
        return ResponseEntity.ok(Success.of(groupService.list()));
    }

    @PostMapping
    public ResponseEntity<Success<WarehouseGroupResponse>> create(@Valid @RequestBody WarehouseGroupRequest request) {
        WarehouseGroupResponse created = groupService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm nhóm kho", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<WarehouseGroupResponse>> update(@PathVariable UUID id, @Valid @RequestBody WarehouseGroupRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật nhóm kho", groupService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        groupService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa nhóm kho", null));
    }
}
