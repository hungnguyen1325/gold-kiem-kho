package vn.futurix.gold.features.organization.controllers;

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
import vn.futurix.gold.features.organization.dtos.BranchGroupRequest;
import vn.futurix.gold.features.organization.dtos.BranchGroupResponse;
import vn.futurix.gold.features.organization.services.BranchGroupService;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Nhóm chi nhánh: /api/branch-groups/** (cần đăng nhập). {id} là uuid của nhóm. */
@RestController
@RequestMapping("/branch-groups")
@RequiredArgsConstructor
public class BranchGroupController {

    private final BranchGroupService groupService;

    /** Tất cả nhóm, dạng phẳng, theo thứ tự hiển thị. */
    @GetMapping
    public ResponseEntity<Success<List<BranchGroupResponse>>> list() {
        return ResponseEntity.ok(Success.of(groupService.list()));
    }

    @PostMapping
    public ResponseEntity<Success<BranchGroupResponse>> create(@Valid @RequestBody BranchGroupRequest request) {
        BranchGroupResponse created = groupService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm nhóm chi nhánh", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<BranchGroupResponse>> update(@PathVariable UUID id, @Valid @RequestBody BranchGroupRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật nhóm chi nhánh", groupService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        groupService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa nhóm chi nhánh", null));
    }
}
