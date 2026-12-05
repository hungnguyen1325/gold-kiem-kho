package vn.futurix.gold.features.finance.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.common.entity.AuditedEntity;
import vn.futurix.gold.features.finance.enums.PaymentKind;

/** Bảng finance.payment_methods: tiền mặt hoặc một tài khoản ngân hàng, gắn một định khoản tự động. */
@Getter
@Setter
@Entity
@Table(name = "payment_methods", schema = "finance")
public class PaymentMethod extends AuditedEntity {

    @NotNull
    @Size(max = 20)
    @Column(name = "code", nullable = false, length = 20, updatable = false)
    private String code;

    @NotNull
    @Size(max = 100)
    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "kind", nullable = false, length = 10)
    private PaymentKind kind;

    @Size(max = 100)
    @Column(name = "bank_name", length = 100)
    private String bankName;

    /** Mã ngân hàng VietQR / NAPAS (BIN 6 số), để tạo mã QR chuyển khoản. */
    @Size(max = 6)
    @Column(name = "bank_bin", length = 6)
    private String bankBin;

    @Size(max = 50)
    @Column(name = "account_number", length = 50)
    private String accountNumber;

    @Size(max = 255)
    @Column(name = "account_holder")
    private String accountHolder;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "posting_rule_id")
    private PostingRule postingRule;

    @NotNull
    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder;

    @NotNull
    @Column(name = "is_active", nullable = false)
    private Boolean isActive;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;
}
