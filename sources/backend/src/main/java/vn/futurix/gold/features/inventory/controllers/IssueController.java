package vn.futurix.gold.features.inventory.controllers;

import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.inventory.dtos.IssueReportLineResponse;
import vn.futurix.gold.features.inventory.services.StockIssueService;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Phiếu xuất kho: /api/issues/**. */
@RestController
@RequestMapping("/issues")
@RequiredArgsConstructor
public class IssueController {

    private final StockIssueService issueService;

    /** Toàn bộ dòng phiếu xuất trong kỳ cho báo cáo. */
    @GetMapping("/report-lines")
    public Success<List<IssueReportLineResponse>> reportLines(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return Success.of(issueService.reportLines(branchId, from, to));
    }
}
