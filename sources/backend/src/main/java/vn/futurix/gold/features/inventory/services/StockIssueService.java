package vn.futurix.gold.features.inventory.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.inventory.dtos.IssueReportLineResponse;
import vn.futurix.gold.features.inventory.repositories.StockIssueRepository;
import vn.futurix.gold.features.organization.repositories.BranchRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Phiếu xuất kho (inventory.issues) — hiện chỉ phục vụ báo cáo. */
@Service
@RequiredArgsConstructor
public class StockIssueService {

    private final StockIssueRepository issueRepository;
    private final BranchRepository branchRepository;

    /** Toàn bộ dòng phiếu xuất trong kỳ; không truyền ngày = không giới hạn. */
    @Transactional(readOnly = true)
    public List<IssueReportLineResponse> reportLines(UUID branchId, LocalDate from, LocalDate to) {
        Long branch = branchId == null ? null : branchRepository.findByUuidAndDeletedAtIsNull(branchId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy chi nhánh")).getId();
        return issueRepository.reportLines(branch,
                        from == null ? LocalDate.of(1900, 1, 1) : from,
                        to == null ? LocalDate.of(9999, 12, 31) : to)
                .stream().map(IssueReportLineResponse::of).toList();
    }
}
