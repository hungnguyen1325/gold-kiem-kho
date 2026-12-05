package vn.futurix.gold.features.inventory.dtos;

import vn.futurix.gold.features.catalog.dtos.ProductResponse;
import vn.futurix.gold.features.inventory.entities.Receipt;
import vn.futurix.gold.features.inventory.entities.ReceiptLine;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Phiếu nhập trả cho client. `lines` chỉ có khi xem một phiếu (danh sách phiếu trả null). */
public record ReceiptResponse(
        UUID id,
        String receiptNo,
        UUID branchId,
        UUID warehouseId,
        UUID supplierId,
        LocalDate receiptDate,
        String note,
        int lineCount,
        BigDecimal totalWeight,
        BigDecimal goldWeight,
        BigDecimal totalCost,
        BigDecimal cashPaidCost,
        BigDecimal transferPaidCost,
        /** Còn nợ nhà cung cấp = tổng − đã trả. */
        BigDecimal debt,
        OffsetDateTime createdAt,
        String createdBy,
        List<ProductResponse> lines, UUID employeeId, String employeeName, java.time.LocalTime transactionTime
) {
    public static ReceiptResponse of(Receipt r, Map<Long, String> names, boolean withLines) {
        List<ReceiptLine> lines = r.getLines();
        BigDecimal total = lines.stream().map(l -> l.getProduct().getTotalWeight()).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal gold = lines.stream().map(l -> l.getProduct().getGoldWeight()).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new ReceiptResponse(r.getUuid(), r.getReceiptNo(), r.getBranch().getUuid(), r.getWarehouse().getUuid(),
                r.getSupplier() == null ? null : r.getSupplier().getUuid(), r.getReceiptDate(), r.getNote(),
                lines.size(), total, gold, r.getTotalCost(), r.getCashPaidCost(), r.getTransferPaidCost(),
                r.getTotalCost().subtract(r.getCashPaidCost()).subtract(r.getTransferPaidCost()),
                r.getCreatedAt(), names.get(r.getCreatedBy()),
                withLines ? lines.stream().map(l -> ProductResponse.of(l.getProduct(), names)).toList() : null, r.getEmployeeId(), r.getEmployeeName(), r.getTransactionTime());
    }
}
