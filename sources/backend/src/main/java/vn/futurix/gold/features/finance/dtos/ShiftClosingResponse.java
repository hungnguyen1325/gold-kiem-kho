package vn.futurix.gold.features.finance.dtos;

import vn.futurix.gold.features.finance.entities.ShiftClosing;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

public record ShiftClosingResponse(UUID id, UUID branchId, LocalDate closingDate, BigDecimal openingCash, BigDecimal salesCashIn,
                                   BigDecimal salesCashOut, BigDecimal salesTransferIn, BigDecimal salesTransferOut,
                                   BigDecimal voucherCashIn, BigDecimal voucherCashOut, BigDecimal expectedCash, BigDecimal countedCash,
                                   BigDecimal difference, int invoiceCount, int voucherCount, String note,
                                   OffsetDateTime createdAt, String createdBy, UUID employeeId, String employeeName) {
    public static ShiftClosingResponse of(ShiftClosing s, Map<Long, String> names) {
        return new ShiftClosingResponse(s.getUuid(), s.getBranch().getUuid(), s.getClosingDate(), s.getOpeningCash(), s.getSalesCashIn(),
                s.getSalesCashOut(), s.getSalesTransferIn(), s.getSalesTransferOut(), s.getVoucherCashIn(), s.getVoucherCashOut(),
                s.getExpectedCash(), s.getCountedCash(), s.getDifference(), s.getInvoiceCount(), s.getVoucherCount(), s.getNote(),
                s.getCreatedAt(), names.get(s.getCreatedBy()), s.getEmployeeId(), s.getEmployeeName());
    }
}
