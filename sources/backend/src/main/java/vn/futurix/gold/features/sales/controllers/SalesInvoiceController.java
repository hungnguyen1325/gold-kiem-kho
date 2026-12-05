package vn.futurix.gold.features.sales.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.sales.dtos.SalesInvoiceRequest;
import vn.futurix.gold.features.sales.dtos.SalesInvoiceResponse;
import vn.futurix.gold.features.sales.dtos.SalesLineReportResponse;
import vn.futurix.gold.features.sales.services.SalesInvoiceService;

import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Hóa đơn mua bán: /api/sales-invoices/**. {id} là uuid của hóa đơn. */
@RestController
@RequestMapping("/sales-invoices")
@RequiredArgsConstructor
public class SalesInvoiceController {

    private final SalesInvoiceService invoiceService;

    /** Tìm hóa đơn (không kèm dòng), mới nhất trước. keyword: số hóa đơn / tên, điện thoại khách / ghi chú; product: mã / tên hàng. */
    @GetMapping
    public ResponseEntity<Success<List<SalesInvoiceResponse>>> search(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID customerId,
            @RequestParam(required = false) String product,
            @RequestParam(required = false) String keyword, @RequestParam(defaultValue = "ALL") String status) {
        return ResponseEntity.ok(Success.of(invoiceService.search(branchId, from, to, customerId, product, keyword, status)));
    }

    /** Toàn bộ dòng hóa đơn trong kỳ (kèm tiền vốn từng món) cho báo cáo bán hàng. */
    @GetMapping("/report-lines")
    public ResponseEntity<Success<List<SalesLineReportResponse>>> reportLines(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(Success.of(invoiceService.reportLines(branchId, from, to)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Success<SalesInvoiceResponse>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(invoiceService.get(id)));
    }

    @PostMapping
    public ResponseEntity<Success<SalesInvoiceResponse>> create(@Valid @RequestBody SalesInvoiceRequest request) {
        SalesInvoiceResponse created = invoiceService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(Success.of("Đã lưu hóa đơn " + created.invoiceNo(), created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Success<SalesInvoiceResponse>> update(@PathVariable UUID id, @Valid @RequestBody SalesInvoiceRequest request) {
        SalesInvoiceResponse updated = invoiceService.update(id, request);
        return ResponseEntity.ok(Success.of("Đã cập nhật hóa đơn " + updated.invoiceNo(), updated));
    }

    @PostMapping("/{id}/settle")
    public ResponseEntity<Success<SalesInvoiceResponse>> settle(@PathVariable UUID id,
            @Valid @RequestBody vn.futurix.gold.features.sales.dtos.SettleInvoiceRequest request) {
        return ResponseEntity.ok(Success.of(invoiceService.settle(id, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        invoiceService.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa hóa đơn", null));
    }
}
