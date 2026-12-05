package vn.futurix.gold.features.inventory.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.inventory.dtos.StockDocRequest;
import vn.futurix.gold.features.inventory.dtos.StockDocResponse;
import vn.futurix.gold.features.inventory.services.StockDocService;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Xuất kho /api/stock-issues, chuyển kho /api/stock-transfers, kiểm kho /api/stocktakes. {id} là uuid. */
@RestController
@RequiredArgsConstructor
public class StockDocController {

    private final StockDocService service;

    @PatchMapping("/stock-issues/{id}")
    public ResponseEntity<Success<StockDocResponse>> updateIssue(@PathVariable UUID id, @Valid @RequestBody vn.futurix.gold.features.inventory.dtos.DocumentHeaderRequest request) {
        return ResponseEntity.ok(Success.of(service.updateIssue(id, request)));
    }

    @PatchMapping("/stock-transfers/{id}")
    public ResponseEntity<Success<StockDocResponse>> updateTransfer(@PathVariable UUID id, @Valid @RequestBody vn.futurix.gold.features.inventory.dtos.DocumentHeaderRequest request) {
        return ResponseEntity.ok(Success.of(service.updateTransfer(id, request)));
    }

    @PatchMapping("/stocktakes/{id}")
    public ResponseEntity<Success<StockDocResponse>> updateStocktake(@PathVariable UUID id, @Valid @RequestBody vn.futurix.gold.features.inventory.dtos.DocumentHeaderRequest request) {
        return ResponseEntity.ok(Success.of(service.updateStocktake(id, request)));
    }


    @GetMapping("/stock-issues")
    public ResponseEntity<Success<List<StockDocResponse>>> issues(@RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(Success.of(service.searchIssues(branchId, from, to, keyword)));
    }

    @GetMapping("/stock-issues/{id}")
    public ResponseEntity<Success<StockDocResponse>> issue(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(service.getIssue(id)));
    }

    @PostMapping("/stock-issues")
    public ResponseEntity<Success<StockDocResponse>> createIssue(@Valid @RequestBody StockDocRequest request) {
        StockDocResponse d = service.createIssue(request);
        return ResponseEntity.status(201).body(Success.of("Đã lưu phiếu xuất " + d.docNo(), d));
    }

    @DeleteMapping("/stock-issues/{id}")
    public ResponseEntity<Success<Void>> deleteIssue(@PathVariable UUID id) {
        service.deleteIssue(id);
        return ResponseEntity.ok(Success.of("Đã xóa phiếu xuất", null));
    }

    @GetMapping("/stock-transfers")
    public ResponseEntity<Success<List<StockDocResponse>>> transfers(@RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(Success.of(service.searchTransfers(branchId, from, to, keyword)));
    }

    @GetMapping("/stock-transfers/{id}")
    public ResponseEntity<Success<StockDocResponse>> transfer(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(service.getTransfer(id)));
    }

    @PostMapping("/stock-transfers")
    public ResponseEntity<Success<StockDocResponse>> createTransfer(@Valid @RequestBody StockDocRequest request) {
        StockDocResponse d = service.createTransfer(request);
        return ResponseEntity.status(201).body(Success.of("Đã lưu phiếu chuyển " + d.docNo(), d));
    }

    @DeleteMapping("/stock-transfers/{id}")
    public ResponseEntity<Success<Void>> deleteTransfer(@PathVariable UUID id) {
        service.deleteTransfer(id);
        return ResponseEntity.ok(Success.of("Đã xóa phiếu chuyển kho", null));
    }

    @GetMapping("/stocktakes")
    public ResponseEntity<Success<List<StockDocResponse>>> stocktakes(@RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(Success.of(service.searchStocktakes(branchId, from, to, keyword)));
    }

    @GetMapping("/stocktakes/{id}")
    public ResponseEntity<Success<StockDocResponse>> stocktake(@PathVariable UUID id) {
        return ResponseEntity.ok(Success.of(service.getStocktake(id)));
    }

    @PostMapping("/stocktakes")
    public ResponseEntity<Success<StockDocResponse>> createStocktake(@Valid @RequestBody StockDocRequest request) {
        StockDocResponse d = service.createStocktake(request);
        return ResponseEntity.status(201).body(Success.of("Đã lưu phiếu kiểm kho " + d.docNo(), d));
    }

    @DeleteMapping("/stocktakes/{id}")
    public ResponseEntity<Success<Void>> deleteStocktake(@PathVariable UUID id) {
        service.deleteStocktake(id);
        return ResponseEntity.ok(Success.of("Đã xóa phiếu kiểm kho", null));
    }
}
