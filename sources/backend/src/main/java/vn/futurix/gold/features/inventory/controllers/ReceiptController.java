package vn.futurix.gold.features.inventory.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.inventory.dtos.ReceiptRequest;
import vn.futurix.gold.features.inventory.dtos.ReceiptReportLineResponse;
import vn.futurix.gold.features.inventory.dtos.ReceiptResponse;
import vn.futurix.gold.features.inventory.services.ReceiptService;

import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Phiếu nhập hàng: /api/receipts/**. {id} là uuid của phiếu. */
@RestController
@RequestMapping("/receipts")
@RequiredArgsConstructor
public class ReceiptController {


    private final ReceiptService receiptService;

    @PatchMapping("/{id}")
    public ResponseEntity<Success<ReceiptResponse>> update(@PathVariable UUID id, @Valid @RequestBody vn.futurix.gold.features.inventory.dtos.DocumentHeaderRequest request) {
        return ResponseEntity.ok(Success.of(receiptService.updateHeader(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        receiptService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa phiếu nhập", null));
    }

    /** Toàn bộ dòng phiếu nhập trong kỳ cho báo cáo. */
    @GetMapping("/report-lines")
    public ResponseEntity<Success<List<ReceiptReportLineResponse>>> reportLines(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(Success.of(receiptService.reportLines(branchId, from, to)));
    }

    /**
     * Tìm phiếu (không kèm dòng), mới nhất trước. Lọc: chi nhánh, từ / đến ngày chứng từ (yyyy-MM-dd), kho, nhà cung cấp,
     * nhóm hàng (cả nhóm con), product (mã / mã vạch / tên món trong phiếu), keyword (số phiếu / ghi chú).
     */
    @GetMapping
    public ResponseEntity<Success<List<ReceiptResponse>>> search(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) UUID supplierId,
            @RequestParam(required = false) UUID groupId,
            @RequestParam(required = false) String product,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(Success.of(receiptService.search(branchId, from, to, warehouseId, supplierId, groupId, product, keyword)));
    }

    /** Một phiếu kèm các món hàng của phiếu. */
    @GetMapping("/{id}")
    public ResponseEntity<Success<ReceiptResponse>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(receiptService.get(id)));
    }

    @PostMapping
    public ResponseEntity<Success<ReceiptResponse>> create(@Valid @RequestBody ReceiptRequest request) {
        ReceiptResponse created = receiptService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã lưu phiếu nhập " + created.receiptNo(), created));
    }
}
