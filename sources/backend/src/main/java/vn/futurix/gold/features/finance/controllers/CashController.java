package vn.futurix.gold.features.finance.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.finance.dtos.*;
import vn.futurix.gold.features.finance.enums.VoucherKind;
import vn.futurix.gold.features.finance.services.CashService;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Thu chi: /api/cash-vouchers; chốt ca: /api/shift-closings (summary = số liệu trong ngày để chốt). */
@RestController
@RequiredArgsConstructor
public class CashController {

    private final CashService service;

    @GetMapping("/cash-vouchers")
    public ResponseEntity<Success<List<CashVoucherResponse>>> search(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) VoucherKind kind,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(Success.of(service.search(branchId, from, to, kind, keyword)));
    }

    @PostMapping("/cash-vouchers")
    public ResponseEntity<Success<CashVoucherResponse>> create(@Valid @RequestBody CashVoucherRequest request) {
        CashVoucherResponse created = service.create(request);
        return ResponseEntity.status(201).body(Success.of("Đã lưu phiếu " + created.voucherNo(), created));
    }

    @PutMapping("/cash-vouchers/{id}")
    public ResponseEntity<Success<CashVoucherResponse>> update(@PathVariable UUID id, @Valid @RequestBody CashVoucherRequest request) {
        CashVoucherResponse updated = service.update(id, request);
        return ResponseEntity.ok(Success.of("Đã cập nhật phiếu " + updated.voucherNo(), updated));
    }

    @DeleteMapping("/cash-vouchers/{id}")
    public ResponseEntity<Success<Void>> delete(@PathVariable UUID id) {
        service.delete(id);
        return ResponseEntity.ok(Success.of("Đã xóa phiếu", null));
    }

    @GetMapping("/shift-closings/summary")
    public ResponseEntity<Success<ShiftSummary>> summary(@RequestParam UUID branchId,
                                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(Success.of(service.summary(branchId, date)));
    }

    @GetMapping("/shift-closings")
    public ResponseEntity<Success<List<ShiftClosingResponse>>> closings(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(Success.of(service.closings(branchId, from, to)));
    }

    @PostMapping("/shift-closings")
    public ResponseEntity<Success<ShiftClosingResponse>> close(@Valid @RequestBody ShiftClosingRequest request) {
        return ResponseEntity.status(201).body(Success.of("Đã chốt ca", service.close(request)));
    }

    @DeleteMapping("/shift-closings/{id}")
    public ResponseEntity<Success<Void>> deleteClosing(@PathVariable UUID id) {
        service.deleteClosing(id);
        return ResponseEntity.ok(Success.of("Đã xóa lần chốt ca", null));
    }
}
