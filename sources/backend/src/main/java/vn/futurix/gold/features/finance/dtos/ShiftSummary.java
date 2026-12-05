package vn.futurix.gold.features.finance.dtos;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Số liệu tiền trong ngày của chi nhánh, để chốt ca.
 * Hóa đơn: khách trả (> 0) thì tiền vào, trả khách (< 0) thì tiền ra; phiếu thu chi tách theo tiền mặt / ngân hàng.
 */
public record ShiftSummary(UUID branchId, LocalDate date, int invoiceCount, BigDecimal salesCashIn, BigDecimal salesCashOut,
                           BigDecimal salesTransferIn, BigDecimal salesTransferOut, int voucherCount, BigDecimal voucherCashIn,
                           BigDecimal voucherCashOut, BigDecimal voucherBankIn, BigDecimal voucherBankOut) {
    /** Tiền mặt theo sổ, chưa cộng tiền đầu ca. */
    public BigDecimal cashFlow() {
        return salesCashIn.subtract(salesCashOut).add(voucherCashIn).subtract(voucherCashOut);
    }
}
