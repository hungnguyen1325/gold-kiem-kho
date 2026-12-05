package vn.futurix.gold.features.catalog.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.catalog.dtos.ProductRequest;
import vn.futurix.gold.features.catalog.dtos.ProductResponse;
import vn.futurix.gold.features.catalog.services.ProductService;
import vn.futurix.gold.features.catalog.dtos.ProductCodeRequest;
import vn.futurix.gold.features.catalog.dtos.ProductCodeResponse;
import vn.futurix.gold.features.catalog.dtos.ProductIdsRequest;
import vn.futurix.gold.features.catalog.dtos.ProductReceiveRequest;
import vn.futurix.gold.features.catalog.enums.ProductStatus;

import java.net.URI;
import java.util.List;
import java.util.UUID;

/** Hàng hóa: /api/products/** (cần đăng nhập). {id} là uuid. */
@RestController
@RequestMapping("/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;

    @GetMapping
    public ResponseEntity<Success<List<ProductResponse>>> search(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) UUID groupId,
            @RequestParam(required = false) ProductStatus status,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(Success.of(productService.search(branchId, groupId, status, keyword)));
    }

    /** Tra một món theo đúng mã hàng hoặc mã vạch (quét tem ở màn bán hàng). */
    @GetMapping("/lookup")
    public ResponseEntity<Success<ProductResponse>> lookup(@RequestParam UUID branchId, @RequestParam String code) {
        return ResponseEntity.ok(Success.of(productService.lookup(branchId, code)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Success<ProductResponse>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(productService.get(id)));
    }

    @PostMapping
    public ResponseEntity<Success<ProductResponse>> create(@Valid @RequestBody ProductRequest request) {
        ProductResponse created = productService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã thêm hàng hóa", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<ProductResponse>> update(@PathVariable UUID id, @Valid @RequestBody ProductRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật hàng hóa", productService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        productService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa hàng hóa", null));
    }

    /** Nhập kho các hàng chưa nhập kho. */
    @PostMapping("/receive")
    public ResponseEntity<Success<List<ProductResponse>>> receive(@Valid @RequestBody ProductReceiveRequest request) {
        List<ProductResponse> received = productService.receive(request);
        return ResponseEntity.ok(Success.of("Đã nhập kho " + received.size() + " hàng", received));
    }

    /** Cấp trước mã hàng + mã vạch cho các món sắp thêm (dòng phiếu nhập chưa lưu). */
    @PostMapping("/codes")
    public ResponseEntity<Success<List<ProductCodeResponse>>> allocateCodes(@Valid @RequestBody ProductCodeRequest request) {
        return ResponseEntity.ok(Success.of(productService.allocateCodes(request)));
    }

    /** Ghi nhận đã in tem. */
    @PostMapping("/tags-printed")
    public ResponseEntity<Success<List<ProductResponse>>> tagsPrinted(@Valid @RequestBody ProductIdsRequest request) {
        return ResponseEntity.ok(Success.of(productService.markTagsPrinted(request)));
    }
}
