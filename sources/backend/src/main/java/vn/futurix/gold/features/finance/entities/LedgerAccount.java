package vn.futurix.gold.features.finance.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.common.entity.AuditedEntity;

/** Bảng finance.accounts: một tài khoản kế toán (cây nhiều cấp), dùng chung mọi chi nhánh. */
@Getter
@Setter
@Entity
@Table(name = "accounts", schema = "finance")
public class LedgerAccount extends AuditedEntity {

    @NotNull
    @Size(max = 20)
    @Column(name = "code", nullable = false, length = 20, updatable = false)
    private String code;

    @NotNull
    @Size(max = 300)
    @Column(name = "name", nullable = false, length = 300)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private LedgerAccount parent;

    @NotNull
    @Column(name = "is_ledger", nullable = false)
    private Boolean isLedger;

    @NotNull
    @Column(name = "is_debt", nullable = false)
    private Boolean isDebt;

    @NotNull
    @Column(name = "is_active", nullable = false)
    private Boolean isActive;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;
}
