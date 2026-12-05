package vn.futurix.gold.features.inventory.dtos;

import vn.futurix.gold.features.inventory.entities.IssueLine;
import vn.futurix.gold.features.inventory.enums.IssueReason;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Một dòng phiếu xuất kho kèm thông tin đầu phiếu, dùng cho báo cáo xuất kho
 * (bảng kê phiếu xuất và tổng hợp hàng xuất).
 */
public record IssueReportLineResponse(
        UUID issueId,
        String issueNo,
        LocalDate issueDate,
        IssueReason reason,
        UUID supplierId,
        String supplierName,
        UUID branchId,
        String note,
        int lineNo,
        UUID productId,
        UUID productGroupId,
        String productGroupName,
        String code,
        String subCode,
        String name,
        String goldTypeCode,
        String goldTypeName,
        UUID warehouseId,
        String warehouseName,
        BigDecimal totalWeight,
        BigDecimal stoneWeight,
        BigDecimal goldWeight,
        BigDecimal capitalCost
) {
    public static IssueReportLineResponse of(IssueLine line) {
        var issue = line.getIssue();
        var product = line.getProduct();
        var group = product.getGroup();
        var gold = product.getGoldType();
        return new IssueReportLineResponse(
                issue.getUuid(), issue.getIssueNo(), issue.getIssueDate(), issue.getReason(),
                issue.getSupplier() == null ? null : issue.getSupplier().getUuid(),
                issue.getSupplier() == null ? null : issue.getSupplier().getName(),
                issue.getBranch().getUuid(), issue.getNote(),
                line.getLineNo(),
                product.getUuid(), group.getUuid(), group.getName(),
                product.getCode(), product.getSubCode(), product.getName(),
                gold.getCode(), gold.getName(),
                line.getWarehouse().getUuid(), line.getWarehouse().getName(),
                product.getTotalWeight(), product.getStoneWeight(), product.getGoldWeight(),
                line.getCapitalCost());
    }
}
