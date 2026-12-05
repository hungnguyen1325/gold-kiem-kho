package vn.futurix.gold.features.sales.dtos;

import vn.futurix.gold.features.sales.entities.SalesInvoice;
import vn.futurix.gold.features.sales.entities.SalesInvoiceLine;
import vn.futurix.gold.features.sales.enums.InvoiceLineKind;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Hóa đơn trả cho client. `lines` chỉ có khi xem một hóa đơn (danh sách trả null). */
public record SalesInvoiceResponse(
        UUID id,
        String invoiceNo,
        UUID branchId,
        LocalDate invoiceDate,
        UUID customerId,
        String customerName,
        String customerPhone,
        String staffName,
        UUID saleRuleId,
        String saleRuleCode,
        UUID buyRuleId,
        String buyRuleCode,
        UUID sellWarehouseId,
        UUID buyWarehouseId,
        String note,
        int sellCount,
        int buyCount,
        BigDecimal sellAmount,
        BigDecimal buyAmount,
        BigDecimal discountAmount,
        BigDecimal wastageAmount,
        BigDecimal netAmount,
        BigDecimal transferAmount,
        BigDecimal cashAmount,
        UUID transferMethodId,
        OffsetDateTime createdAt,
        String createdBy,
        OffsetDateTime updatedAt,
        String updatedBy,
        List<SalesInvoiceLineResponse> lines, UUID employeeId, String employeeName, java.time.LocalTime transactionTime, String status, OffsetDateTime settledAt
) {
    public static SalesInvoiceResponse of(SalesInvoice i, Map<Long, String> names, boolean withLines) {
        List<SalesInvoiceLine> lines = i.getLines();
        int sell = (int) lines.stream().filter(l -> l.getKind() == InvoiceLineKind.SELL).count();
        return new SalesInvoiceResponse(i.getUuid(), i.getInvoiceNo(), i.getBranch().getUuid(), i.getInvoiceDate(),
                i.getCustomer() == null ? null : i.getCustomer().getUuid(), i.getCustomerName(), i.getCustomerPhone(), i.getStaffName(),
                i.getSaleRule() == null ? null : i.getSaleRule().getUuid(), i.getSaleRule() == null ? null : i.getSaleRule().getCode(),
                i.getBuyRule() == null ? null : i.getBuyRule().getUuid(), i.getBuyRule() == null ? null : i.getBuyRule().getCode(),
                i.getSellWarehouse() == null ? null : i.getSellWarehouse().getUuid(),
                i.getBuyWarehouse() == null ? null : i.getBuyWarehouse().getUuid(),
                i.getNote(), sell, lines.size() - sell,
                i.getSellAmount(), i.getBuyAmount(), i.getDiscountAmount(), i.getWastageAmount(), i.getNetAmount(),
                i.getTransferAmount(), i.getCashAmount(), i.getTransferMethod() == null ? null : i.getTransferMethod().getUuid(),
                i.getCreatedAt(), names.get(i.getCreatedBy()), i.getUpdatedAt(), names.get(i.getUpdatedBy()),
                withLines ? lines.stream().map(SalesInvoiceLineResponse::of).toList() : null, i.getEmployeeId(), i.getEmployeeName(), i.getTransactionTime(), i.getStatus(), i.getSettledAt());
    }
}
