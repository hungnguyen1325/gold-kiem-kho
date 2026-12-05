package vn.futurix.gold.features.organization.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.organization.dtos.BranchRequest;
import vn.futurix.gold.features.organization.dtos.BranchResponse;
import vn.futurix.gold.features.organization.services.BranchService;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Quản trị chi nhánh: /api/branches/** (cần đăng nhập). {id} là uuid của chi nhánh. */
@RestController
@RequestMapping("/branches")
@RequiredArgsConstructor
public class BranchController {

    private final BranchService branchService;

    /** Danh sách, lọc theo từ khóa (mã / tên) và trạng thái hoạt động. */
    @GetMapping
    public ResponseEntity<Success<List<BranchResponse>>> search(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Boolean active) {
        return ResponseEntity.ok(Success.of(branchService.search(keyword, active)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Success<BranchResponse>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(branchService.get(id)));
    }

    @PostMapping
    public ResponseEntity<Success<BranchResponse>> create(@Valid @RequestBody BranchRequest request) {
        BranchResponse created = branchService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm chi nhánh", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<BranchResponse>> update(@PathVariable UUID id, @Valid @RequestBody BranchRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật chi nhánh", branchService.update(id, request)));
    }

    @PatchMapping("/{id}/main")
    public ResponseEntity<Success<BranchResponse>> setMain(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of("Đã đặt làm chi nhánh chính", branchService.setMain(id)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        branchService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa chi nhánh", null));
    }
}
