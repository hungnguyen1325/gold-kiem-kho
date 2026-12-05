package vn.futurix.gold.features.inventory.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.common.entity.AuditedEntity;
import vn.futurix.gold.features.organization.entities.Branch;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Bảng inventory.transfers: phiếu chuyển kho trong một chi nhánh. */
@Getter
@Setter
@Entity
@Table(name = "transfers", schema = "inventory")
public class StockTransfer extends AuditedEntity {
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
    @Column(name = "transfer_no", nullable = false, length = 30, updatable = false)
    private String transferNo;

    @NotNull
    @Column(name = "transfer_date", nullable = false)
    private LocalDate transferDate;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "to_warehouse_id", nullable = false)
    private Warehouse toWarehouse;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;

    @OneToMany(mappedBy = "transfer", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("lineNo")
    private List<TransferLine> lines = new ArrayList<>();
}
