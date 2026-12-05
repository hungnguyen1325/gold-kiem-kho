package vn.futurix.gold.features.finance.dtos;

import vn.futurix.gold.features.finance.entities.CashVoucher;
import vn.futurix.gold.features.finance.enums.VoucherKind;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

public record CashVoucherResponse(UUID id, String voucherNo, UUID branchId, VoucherKind kind, LocalDate voucherDate,
                                  UUID paymentMethodId, String paymentMethodName, UUID postingRuleId, String postingRuleCode,
                                  BigDecimal amount, String partnerName, String reason, String note,
                                  OffsetDateTime createdAt, String createdBy, OffsetDateTime updatedAt, String updatedBy, UUID employeeId, String employeeName, java.time.LocalTime transactionTime, UUID invoiceId) {
    public static CashVoucherResponse of(CashVoucher v, Map<Long, String> names) {
        return new CashVoucherResponse(v.getUuid(), v.getVoucherNo(), v.getBranch().getUuid(), v.getKind(), v.getVoucherDate(),
                v.getPaymentMethod().getUuid(), v.getPaymentMethod().getName(),
                v.getPostingRule() == null ? null : v.getPostingRule().getUuid(), v.getPostingRule() == null ? null : v.getPostingRule().getCode(),
                v.getAmount(), v.getPartnerName(), v.getReason(), v.getNote(),
                v.getCreatedAt(), names.get(v.getCreatedBy()), v.getUpdatedAt(), names.get(v.getUpdatedBy()), v.getEmployeeId(), v.getEmployeeName(), v.getTransactionTime(), v.getInvoiceId());
    }
}
