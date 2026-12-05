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

/** Bảng inventory.stocktakes: phiếu kiểm kho (chỉ ghi nhận, không điều chỉnh kho). */
@Getter
@Setter
@Entity
@Table(name = "stocktakes", schema = "inventory")
public class Stocktake extends AuditedEntity {
    @Column(name = "transaction_time")
    private java.time.LocalTime transactionTime;
    @Column(name = "employee_name", length = 255)
    private String employeeName;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "branch_id", nullable = false, updatable = false)
    private Branch branch;

    @NotNull @Size(max = 30)
    @Column(name = "stocktake_no", nullable = false, length = 30, updatable = false)
    private String stocktakeNo;

    @NotNull
    @Column(name = "stocktake_date", nullable = false)
    private LocalDate stocktakeDate;

    /** Kho được kiểm; null = mọi kho của chi nhánh. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "warehouse_id", updatable = false)
    private Warehouse warehouse;

    @Column(name = "group_uuid")
    private java.util.UUID groupId;
    @Column(name = "employee_uuid")
    private java.util.UUID employeeId;

    @NotNull @Column(name = "expected_count", nullable = false)
    private Integer expectedCount;
    @NotNull @Column(name = "found_count", nullable = false)
    private Integer foundCount;
    @NotNull @Column(name = "missing_count", nullable = false)
    private Integer missingCount;
    @NotNull @Column(name = "extra_count", nullable = false)
    private Integer extraCount;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;

    @OneToMany(mappedBy = "stocktake", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<StocktakeLine> lines = new ArrayList<>();
}
