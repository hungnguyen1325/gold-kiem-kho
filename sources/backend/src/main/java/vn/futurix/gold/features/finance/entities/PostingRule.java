package vn.futurix.gold.features.finance.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.common.entity.AuditedEntity;

/** Bảng finance.posting_rules: định khoản tự động (mã → tài khoản), là hình thức bán / mua trên hóa đơn. */
@Getter
@Setter
@Entity
@Table(name = "posting_rules", schema = "finance")
public class PostingRule extends AuditedEntity {

    @NotNull
    @Size(max = 20)
    @Column(name = "code", nullable = false, length = 20, updatable = false)
    private String code;

    @NotNull
    @Size(max = 300)
    @Column(name = "name", nullable = false, length = 300)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private LedgerAccount account;

    @NotNull
    @Column(name = "use_sell", nullable = false)
    private Boolean useSell;

    @NotNull
    @Column(name = "use_buy", nullable = false)
    private Boolean useBuy;

    @NotNull
    @Column(name = "is_active", nullable = false)
    private Boolean isActive;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;
}
