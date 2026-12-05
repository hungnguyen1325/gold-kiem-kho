package vn.futurix.gold.features.inventory.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.common.entity.AuditedEntity;
import vn.futurix.gold.features.inventory.enums.IssueReason;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.partner.entities.Supplier;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Bảng inventory.issues: phiếu xuất kho. */
@Getter
@Setter
@Entity
@Table(name = "issues", schema = "inventory")
public class StockIssue extends AuditedEntity {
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

    @NotNull @Size(max = 30)
    @Column(name = "issue_no", nullable = false, length = 30, updatable = false)
    private String issueNo;

    @NotNull
    @Column(name = "issue_date", nullable = false)
    private LocalDate issueDate;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "reason", nullable = false, length = 20)
    private IssueReason reason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "supplier_id")
    private Supplier supplier;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;

    @OneToMany(mappedBy = "issue", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("lineNo")
    private List<IssueLine> lines = new ArrayList<>();
}
