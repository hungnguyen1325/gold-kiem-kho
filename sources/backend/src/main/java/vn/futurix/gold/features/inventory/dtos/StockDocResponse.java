package vn.futurix.gold.features.inventory.dtos;

import vn.futurix.gold.features.catalog.dtos.ProductResponse;
import vn.futurix.gold.features.inventory.enums.IssueReason;
import vn.futurix.gold.features.inventory.enums.StocktakeResult;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Phiếu xuất / chuyển / kiểm kho trả cho client (một dạng chung; trường không thuộc loại phiếu thì null).
 * warehouseId: xuất = null, chuyển = kho nhận, kiểm = kho được kiểm. lines chỉ có khi xem một phiếu.
 */
public record StockDocResponse(
        UUID id, String docNo, UUID branchId, LocalDate date, IssueReason reason, UUID supplierId, UUID warehouseId, String note,
        int lineCount, Integer expectedCount, Integer foundCount, Integer missingCount, Integer extraCount,
        OffsetDateTime createdAt, String createdBy, List<Line> lines, UUID groupId, UUID employeeId, String employeeName, java.time.LocalTime transactionTime
) {
    /** Một món của phiếu: warehouseId = kho trước khi xuất / chuyển, hoặc kho sổ sách lúc kiểm. */
    public record Line(Integer lineNo, UUID warehouseId, StocktakeResult result, BigDecimal capitalCost, ProductResponse product) {
    }
}
