package vn.futurix.gold.features.inventory.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.common.entity.AuditedEntity;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.partner.entities.Supplier;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Bảng inventory.receipts: phiếu nhập hàng của một chi nhánh vào một kho. */
@Getter
@Setter
@Entity
@Table(name = "receipts", schema = "inventory")
public class Receipt extends AuditedEntity {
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
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "warehouse_id", nullable = false)
    private Warehouse warehouse;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "supplier_id")
    private Supplier supplier;

    /** PN2612-0001: theo chi nhánh, đánh số lại mỗi tháng. */
    @Size(max = 30)
    @NotNull
    @Column(name = "receipt_no", nullable = false, length = 30, updatable = false)
    private String receiptNo;

    @NotNull
    @Column(name = "receipt_date", nullable = false)
    private LocalDate receiptDate;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;

    /** Tổng tiền vốn các dòng = phải trả nhà cung cấp. */
    @NotNull
    @Column(name = "total_cost", nullable = false, precision = 24, scale = 6)
    private BigDecimal totalCost;

    @NotNull
    @Column(name = "cash_paid_cost", nullable = false, precision = 24, scale = 6)
    private BigDecimal cashPaidCost;

    @NotNull
    @Column(name = "transfer_paid_cost", nullable = false, precision = 24, scale = 6)
    private BigDecimal transferPaidCost;

    @OneToMany(mappedBy = "receipt", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("lineNo")
    private List<ReceiptLine> lines = new ArrayList<>();
}
