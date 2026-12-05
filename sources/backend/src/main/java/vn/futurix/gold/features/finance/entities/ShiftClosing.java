package vn.futurix.gold.features.finance.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.common.entity.AuditedEntity;
import vn.futurix.gold.features.organization.entities.Branch;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Bảng finance.shift_closings: một lần chốt ca của chi nhánh (số liệu chụp lại lúc chốt). */
@Getter
@Setter
@Entity
@Table(name = "shift_closings", schema = "finance")
public class ShiftClosing extends AuditedEntity {
    @Column(name = "employee_uuid")
    private java.util.UUID employeeId;
    @Column(name = "employee_name", length = 255)
    private String employeeName;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "branch_id", nullable = false, updatable = false)
    private Branch branch;

    @NotNull
    @Column(name = "closing_date", nullable = false)
    private LocalDate closingDate;

    @NotNull @Column(name = "opening_cash", nullable = false, precision = 24, scale = 6)
    private BigDecimal openingCash;
    @NotNull @Column(name = "sales_cash_in", nullable = false, precision = 24, scale = 6)
    private BigDecimal salesCashIn;
    @NotNull @Column(name = "sales_cash_out", nullable = false, precision = 24, scale = 6)
    private BigDecimal salesCashOut;
    @NotNull @Column(name = "sales_transfer_in", nullable = false, precision = 24, scale = 6)
    private BigDecimal salesTransferIn;
    @NotNull @Column(name = "sales_transfer_out", nullable = false, precision = 24, scale = 6)
    private BigDecimal salesTransferOut;
    @NotNull @Column(name = "voucher_cash_in", nullable = false, precision = 24, scale = 6)
    private BigDecimal voucherCashIn;
    @NotNull @Column(name = "voucher_cash_out", nullable = false, precision = 24, scale = 6)
    private BigDecimal voucherCashOut;
    @NotNull @Column(name = "expected_cash", nullable = false, precision = 24, scale = 6)
    private BigDecimal expectedCash;
    @NotNull @Column(name = "counted_cash", nullable = false, precision = 24, scale = 6)
    private BigDecimal countedCash;
    @NotNull @Column(name = "difference", nullable = false, precision = 24, scale = 6)
    private BigDecimal difference;
    @NotNull @Column(name = "invoice_count", nullable = false)
    private Integer invoiceCount;
    @NotNull @Column(name = "voucher_count", nullable = false)
    private Integer voucherCount;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;
}
