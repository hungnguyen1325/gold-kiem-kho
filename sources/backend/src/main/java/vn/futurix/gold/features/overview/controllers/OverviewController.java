package vn.futurix.gold.features.overview.controllers;

import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.overview.dtos.GoldPriceSeries;
import vn.futurix.gold.features.overview.dtos.OverviewResponse;
import vn.futurix.gold.features.overview.services.OverviewService;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Trang Tổng quan: /api/overview/**. branchId bỏ trống = mọi chi nhánh;
 * from bỏ trống = từ đầu dữ liệu; to bỏ trống = hôm nay.
 */
@RestController
@RequestMapping("/overview")
@RequiredArgsConstructor
public class OverviewController {

    private final OverviewService overviewService;

    @GetMapping
    public ResponseEntity<Success<OverviewResponse>> overview(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(Success.of(overviewService.overview(branchId, from, to)));
    }

    @GetMapping("/gold-prices")
    public ResponseEntity<Success<GoldPriceSeries>> goldPrices(
            @RequestParam UUID goldTypeId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(Success.of(overviewService.goldPrices(goldTypeId, from, to)));
    }
}
