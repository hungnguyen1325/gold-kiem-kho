package vn.futurix.gold.features.finance.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.common.entity.AuditedEntity;
import vn.futurix.gold.features.finance.enums.VoucherKind;
import vn.futurix.gold.features.organization.entities.Branch;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Bảng finance.cash_vouchers: phiếu thu / phiếu chi của chi nhánh. */
@Getter
@Setter
@Entity
@Table(name = "cash_vouchers", schema = "finance")
public class CashVoucher extends AuditedEntity {
    @Column(name = "invoice_uuid")
    private java.util.UUID invoiceId;
    @Column(name = "transaction_time")
    private java.time.LocalTime transactionTime;
    @Column(name = "employee_uuid")
    private java.util.UUID employeeId;
    @Column(name = "employee_name", length = 255)
    private String employeeName;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "branch_id", nullable = false, updatable = false)
    private Branch branch;

    @NotNull
    @Size(max = 30)
    @Column(name = "voucher_no", nullable = false, length = 30, updatable = false)
    private String voucherNo;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "kind", nullable = false, length = 10, updatable = false)
    private VoucherKind kind;

    @NotNull
    @Column(name = "voucher_date", nullable = false)
    private LocalDate voucherDate;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "payment_method_id", nullable = false)
    private PaymentMethod paymentMethod;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "posting_rule_id")
    private PostingRule postingRule;

    @NotNull
    @Column(name = "amount", nullable = false, precision = 24, scale = 6)
    private BigDecimal amount;

    @Size(max = 255)
    @Column(name = "partner_name")
    private String partnerName;

    @NotNull
    @Size(max = 500)
    @Column(name = "reason", nullable = false, length = 500)
    private String reason;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;
}
